import base64
import json
import math
import os
import re
from email.mime.text import MIMEText
from email.utils import getaddresses
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from flask import Flask, Response, jsonify, request, send_from_directory
from flask_cors import CORS
from google.oauth2 import service_account
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError

from config import (
    DEMO_PASSWORD,
    DEMO_USERNAME,
    GOOGLE_SCOPES,
    SERVICE_ACCOUNT_FILE,
)

app = Flask(__name__)

# Allow the React dev server to call this API during local development.
CORS(app, resources={r"/api/*": {"origins": "*"}})

EMAILS_PATH = Path(__file__).with_name("emails.json")

# Absolute path to the React build output for SPA routing.
BUILD_DIR = Path(__file__).resolve().parent.parent / "client" / "build"


def load_emails():
    # Read the saved email list from disk.
    if not EMAILS_PATH.exists():
        return []
    try:
        data = json.loads(EMAILS_PATH.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return []
    return data if isinstance(data, list) else []


def save_emails(emails):
    # Persist the current email list back to disk.
    EMAILS_PATH.write_text(json.dumps(emails, indent=2), encoding="utf-8")


if not EMAILS_PATH.exists():
    # Ensure the storage file exists for first run.
    save_emails([])


def resolve_service_account_path():
    # Resolve the service account JSON path from env or local file.
    if not SERVICE_ACCOUNT_FILE:
        raise RuntimeError("Service account file path is not configured.")

    service_path = Path(SERVICE_ACCOUNT_FILE)
    if not service_path.is_absolute():
        service_path = (Path(__file__).parent / service_path).resolve()

    if not service_path.exists():
        raise RuntimeError("Service account file not found.")

    return service_path


def get_gmail_service(user_email):
    # Build a Gmail API client for the delegated user mailbox.
    service_path = resolve_service_account_path()
    credentials = service_account.Credentials.from_service_account_file(
        str(service_path),
        scopes=GOOGLE_SCOPES,
        subject=user_email,
    )
    return build("gmail", "v1", credentials=credentials, cache_discovery=False)


def validate_mailbox(user_email):
    # Validate that the mailbox is registered in emails.json.
    if not user_email:
        return "Email is required."

    emails = load_emails()
    if user_email not in emails:
        return "Email is not registered in emails.json."

    return ""


@app.post("/api/login")
def login():
    # Read the posted JSON credentials.
    payload = request.get_json(silent=True) or {}
    username = (payload.get("username") or "").strip()
    password = payload.get("password") or ""

    # Compare with values stored in config.py.
    is_valid = username == DEMO_USERNAME and password == DEMO_PASSWORD
    if not is_valid:
        return jsonify({"ok": False, "message": "Invalid credentials."}), 401

    return jsonify({"ok": True})


@app.get("/api/emails")
def list_emails():
    # Return the stored list of email IDs.
    return jsonify({"emails": load_emails()})


@app.post("/api/emails")
def add_email():
    # Add a new email ID to the stored list.
    payload = request.get_json(silent=True) or {}
    email = (payload.get("email") or "").strip()
    if not email:
        return jsonify({"error": "Email is required."}), 400

    emails = load_emails()
    if email in emails:
        return jsonify({"error": "Email already exists."}), 409

    emails.append(email)
    save_emails(emails)
    return jsonify({"emails": emails})


@app.delete("/api/emails")
def remove_email():
    # Remove the requested email ID from storage.
    payload = request.get_json(silent=True) or {}
    email = (payload.get("email") or "").strip()
    if not email:
        return jsonify({"error": "Email is required."}), 400

    emails = load_emails()
    if email not in emails:
        return jsonify({"error": "Email not found."}), 404

    emails.remove(email)
    save_emails(emails)
    return jsonify({"emails": emails})


@app.get("/api/gmail/summary")
def gmail_summary():
    # Return Gmail profile and label stats for the selected mailbox.
    user_email = (request.args.get("user") or "").strip()
    validation_error = validate_mailbox(user_email)
    if validation_error:
        return jsonify({"error": validation_error}), 400

    try:
        service = get_gmail_service(user_email)
        profile = service.users().getProfile(userId="me").execute()

        label_ids = ["INBOX", "SENT", "DRAFT", "SPAM", "TRASH"]
        labels = {}
        for label_id in label_ids:
            label = service.users().labels().get(userId="me", id=label_id).execute()
            labels[label_id] = {
                "messagesTotal": label.get("messagesTotal", 0),
                "messagesUnread": label.get("messagesUnread", 0),
            }

        return jsonify({"profile": profile, "labels": labels})
    except HttpError as err:
        return jsonify({"error": "Gmail API error.", "details": str(err)}), 502
    except RuntimeError as err:
        return jsonify({"error": str(err)}), 500


def extract_headers(headers):
    # Extract common headers from Gmail metadata.
    wanted = {"subject", "from", "to", "date"}
    results = {}
    for header in headers:
        name = (header.get("name") or "").lower()
        if name in wanted:
            results[name] = header.get("value") or ""
    return results


def get_header_value(headers, header_name):
    # Return the header value for a specific header name.
    wanted = header_name.lower()
    for header in headers:
        if (header.get("name") or "").lower() == wanted:
            return header.get("value") or ""
    return ""


def decode_base64url(data):
    # Decode Gmail base64url payloads safely.
    if not data:
        return ""
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding).decode("utf-8", errors="replace")


def extract_body_and_attachments(payload):
    # Extract HTML/text body and attachments from a message payload.
    html_body = ""
    text_body = ""
    attachments = []

    def walk_parts(part):
        nonlocal html_body, text_body, attachments
        mime_type = part.get("mimeType", "")
        filename = part.get("filename", "")
        body = part.get("body", {}) or {}
        data = body.get("data")
        attachment_id = body.get("attachmentId")

        if filename and attachment_id:
            attachments.append(
                {
                    "filename": filename,
                    "mimeType": mime_type,
                    "attachmentId": attachment_id,
                    "size": body.get("size", 0),
                }
            )
            return

        if mime_type == "text/html" and data and not html_body:
            html_body = decode_base64url(data)
        elif mime_type == "text/plain" and data and not text_body:
            text_body = decode_base64url(data)

        for child in part.get("parts", []) or []:
            walk_parts(child)

    walk_parts(payload)

    return html_body, text_body, attachments


@app.get("/api/gmail/search")
def gmail_search():
    # Run a Gmail query for the selected mailbox.
    user_email = (request.args.get("user") or "").strip()
    query = (request.args.get("q") or "").strip()
    max_results = request.args.get("max", "20")
    page_token = (request.args.get("pageToken") or "").strip()

    validation_error = validate_mailbox(user_email)
    if validation_error:
        return jsonify({"error": validation_error}), 400

    try:
        limit = max(1, min(int(max_results), 50))
    except ValueError:
        limit = 20

    try:
        service = get_gmail_service(user_email)
        list_params = {"userId": "me", "q": query, "maxResults": limit}
        if page_token:
            list_params["pageToken"] = page_token
        response = service.users().messages().list(**list_params).execute()
        messages = response.get("messages", [])

        results = []
        for message in messages:
            message_id = message.get("id")
            if not message_id:
                continue

            detail = (
                service.users()
                .messages()
                .get(
                    userId="me",
                    id=message_id,
                    format="metadata",
                    metadataHeaders=["Subject", "From", "To", "Date"],
                )
                .execute()
            )
            headers = extract_headers(detail.get("payload", {}).get("headers", []))

            results.append(
                {
                    "id": detail.get("id"),
                    "threadId": detail.get("threadId"),
                    "snippet": detail.get("snippet", ""),
                    "subject": headers.get("subject", ""),
                    "from": headers.get("from", ""),
                    "to": headers.get("to", ""),
                    "date": headers.get("date", ""),
                }
            )

        return jsonify(
            {
                "query": query,
                "results": results,
                "nextPageToken": response.get("nextPageToken", ""),
            }
        )
    except HttpError as err:
        return jsonify({"error": "Gmail API error.", "details": str(err)}), 502
    except RuntimeError as err:
        return jsonify({"error": str(err)}), 500


@app.get("/api/gmail/messages")
def gmail_messages():
    # List sent or received messages for a specific email ID.
    user_email = (request.args.get("user") or "").strip()
    target_email = (request.args.get("email") or "").strip()
    message_type = (request.args.get("type") or "received").strip().lower()
    start_date = (request.args.get("start") or "").strip()
    end_date = (request.args.get("end") or "").strip()
    tz_offset = request.args.get("tz", "")
    max_results = request.args.get("max", "50")
    page_token = (request.args.get("pageToken") or "").strip()

    validation_error = validate_mailbox(user_email)
    if validation_error:
        return jsonify({"error": validation_error}), 400
    if not target_email:
        return jsonify({"error": "Target email is required."}), 400

    try:
        tz_offset_minutes = int(tz_offset)
    except ValueError:
        tz_offset_minutes = 0

    try:
        limit = max(1, min(int(max_results), 100))
    except ValueError:
        limit = 50

    date_query = build_date_query(start_date, end_date, tz_offset_minutes)
    if message_type == "sent":
        base_query = f"in:sent to:{target_email}"
    else:
        base_query = f"in:inbox from:{target_email}"

    query = f"{base_query} {date_query}".strip()

    try:
        service = get_gmail_service(user_email)
        list_params = {"userId": "me", "q": query, "maxResults": limit}
        if page_token:
            list_params["pageToken"] = page_token
        response = service.users().messages().list(**list_params).execute()
        messages = response.get("messages", [])
        next_token = response.get("nextPageToken", "")

        results = []
        for message in messages:
            message_id = message.get("id")
            if not message_id:
                continue

            detail = (
                service.users()
                .messages()
                .get(
                    userId="me",
                    id=message_id,
                    format="metadata",
                    metadataHeaders=["Subject", "From", "To", "Cc", "Date"],
                )
                .execute()
            )
            headers = detail.get("payload", {}).get("headers", [])
            results.append(
                {
                    "id": detail.get("id"),
                    "threadId": detail.get("threadId"),
                    "snippet": detail.get("snippet", ""),
                    "subject": get_header_value(headers, "Subject"),
                    "from": get_header_value(headers, "From"),
                    "to": get_header_value(headers, "To"),
                    "cc": get_header_value(headers, "Cc"),
                    "date": get_header_value(headers, "Date"),
                }
            )

        return jsonify(
            {"query": query, "results": results, "nextPageToken": next_token}
        )
    except HttpError as err:
        return jsonify({"error": "Gmail API error.", "details": str(err)}), 502
    except RuntimeError as err:
        return jsonify({"error": str(err)}), 500


@app.get("/api/gmail/message")
def gmail_message_detail():
    # Return the full message body and attachments.
    user_email = (request.args.get("user") or "").strip()
    message_id = (request.args.get("id") or "").strip()

    validation_error = validate_mailbox(user_email)
    if validation_error:
        return jsonify({"error": validation_error}), 400
    if not message_id:
        return jsonify({"error": "Message ID is required."}), 400

    try:
        service = get_gmail_service(user_email)
        detail = (
            service.users()
            .messages()
            .get(userId="me", id=message_id, format="full")
            .execute()
        )
        payload = detail.get("payload", {}) or {}
        headers = payload.get("headers", []) or []
        html_body, text_body, attachments = extract_body_and_attachments(payload)

        response = {
            "id": detail.get("id"),
            "threadId": detail.get("threadId"),
            "snippet": detail.get("snippet", ""),
            "subject": get_header_value(headers, "Subject"),
            "from": get_header_value(headers, "From"),
            "to": get_header_value(headers, "To"),
            "cc": get_header_value(headers, "Cc"),
            "date": get_header_value(headers, "Date"),
            "messageId": get_header_value(headers, "Message-ID"),
            "references": get_header_value(headers, "References"),
            "inReplyTo": get_header_value(headers, "In-Reply-To"),
            "body": {"html": html_body, "text": text_body},
            "attachments": attachments,
        }

        return jsonify(response)
    except HttpError as err:
        return jsonify({"error": "Gmail API error.", "details": str(err)}), 502
    except RuntimeError as err:
        return jsonify({"error": str(err)}), 500


@app.get("/api/gmail/message/raw")
def gmail_message_raw():
    # Download the raw RFC822 email for the given message.
    user_email = (request.args.get("user") or "").strip()
    message_id = (request.args.get("id") or "").strip()

    validation_error = validate_mailbox(user_email)
    if validation_error:
        return jsonify({"error": validation_error}), 400
    if not message_id:
        return jsonify({"error": "Message ID is required."}), 400

    try:
        service = get_gmail_service(user_email)
        detail = (
            service.users()
            .messages()
            .get(userId="me", id=message_id, format="raw")
            .execute()
        )
        raw_data = detail.get("raw", "")
        raw_bytes = base64.urlsafe_b64decode(raw_data + "=" * (-len(raw_data) % 4))
        filename = f"gmail-message-{message_id}.eml"
        return Response(
            raw_bytes,
            mimetype="message/rfc822",
            headers={"Content-Disposition": f"attachment; filename={filename}"},
        )
    except HttpError as err:
        return jsonify({"error": "Gmail API error.", "details": str(err)}), 502
    except RuntimeError as err:
        return jsonify({"error": str(err)}), 500


@app.get("/api/gmail/attachment")
def gmail_attachment():
    # Download a Gmail attachment by attachment ID.
    user_email = (request.args.get("user") or "").strip()
    message_id = (request.args.get("messageId") or "").strip()
    attachment_id = (request.args.get("attachmentId") or "").strip()
    filename = (request.args.get("filename") or "attachment").strip()

    validation_error = validate_mailbox(user_email)
    if validation_error:
        return jsonify({"error": validation_error}), 400
    if not message_id or not attachment_id:
        return jsonify({"error": "Attachment identifiers are required."}), 400

    try:
        service = get_gmail_service(user_email)
        attachment = (
            service.users()
            .messages()
            .attachments()
            .get(userId="me", messageId=message_id, id=attachment_id)
            .execute()
        )
        data = attachment.get("data", "")
        raw_bytes = base64.urlsafe_b64decode(data + "=" * (-len(data) % 4))
        safe_name = re.sub(r"[^A-Za-z0-9._-]", "_", filename)
        return Response(
            raw_bytes,
            mimetype="application/octet-stream",
            headers={"Content-Disposition": f"attachment; filename={safe_name}"},
        )
    except HttpError as err:
        return jsonify({"error": "Gmail API error.", "details": str(err)}), 502
    except RuntimeError as err:
        return jsonify({"error": str(err)}), 500


@app.post("/api/gmail/send")
def gmail_send():
    # Send a new message or reply using Gmail API.
    payload = request.get_json(silent=True) or {}
    user_email = (payload.get("user") or "").strip()
    to_value = (payload.get("to") or "").strip()
    cc_value = (payload.get("cc") or "").strip()
    subject = (payload.get("subject") or "").strip()
    body = payload.get("body") or ""
    thread_id = (payload.get("threadId") or "").strip()
    in_reply_to = (payload.get("inReplyTo") or "").strip()
    references = (payload.get("references") or "").strip()

    validation_error = validate_mailbox(user_email)
    if validation_error:
        return jsonify({"error": validation_error}), 400
    if not to_value:
        return jsonify({"error": "Recipient is required."}), 400

    try:
        message = MIMEText(body or "", "plain")
        message["To"] = to_value
        if cc_value:
            message["Cc"] = cc_value
        if subject:
            message["Subject"] = subject
        if in_reply_to:
            message["In-Reply-To"] = in_reply_to
        if references:
            message["References"] = references

        raw = base64.urlsafe_b64encode(message.as_bytes()).decode("utf-8")
        body_payload = {"raw": raw}
        if thread_id:
            body_payload["threadId"] = thread_id

        service = get_gmail_service(user_email)
        result = (
            service.users().messages().send(userId="me", body=body_payload).execute()
        )
        return jsonify({"id": result.get("id"), "threadId": result.get("threadId")})
    except HttpError as err:
        return jsonify({"error": "Gmail API error.", "details": str(err)}), 502
    except RuntimeError as err:
        return jsonify({"error": str(err)}), 500


@app.post("/api/gmail/trash")
def gmail_trash():
    # Move a message to Trash.
    payload = request.get_json(silent=True) or {}
    user_email = (payload.get("user") or "").strip()
    message_id = (payload.get("id") or "").strip()

    validation_error = validate_mailbox(user_email)
    if validation_error:
        return jsonify({"error": validation_error}), 400
    if not message_id:
        return jsonify({"error": "Message ID is required."}), 400

    try:
        service = get_gmail_service(user_email)
        service.users().messages().trash(userId="me", id=message_id).execute()
        return jsonify({"ok": True})
    except HttpError as err:
        return jsonify({"error": "Gmail API error.", "details": str(err)}), 502
    except RuntimeError as err:
        return jsonify({"error": str(err)}), 500


def local_date_to_epoch(date_str, tz_offset_minutes):
    # Convert a local YYYY-MM-DD to a UTC epoch using the client's timezone offset.
    local_date = datetime.strptime(date_str, "%Y-%m-%d")
    utc_date = local_date + timedelta(minutes=tz_offset_minutes)
    return int(utc_date.replace(tzinfo=timezone.utc).timestamp())


def build_date_query(start_date, end_date, tz_offset_minutes):
    # Convert date range to Gmail epoch-based query syntax.
    parts = []
    try:
        if start_date:
            start_epoch = local_date_to_epoch(start_date, tz_offset_minutes)
            parts.append(f"after:{max(0, start_epoch - 1)}")
    except ValueError:
        pass

    try:
        if end_date:
            end_epoch = local_date_to_epoch(end_date, tz_offset_minutes) + 86400
            parts.append(f"before:{end_epoch}")
    except ValueError:
        pass

    return " ".join(parts)


def count_messages(service, query, return_ids=False):
    # Count messages by walking all pages for an exact total.
    total = 0
    page_token = None
    ids = []

    while True:
        response = (
            service.users()
            .messages()
            .list(userId="me", q=query, maxResults=500, pageToken=page_token)
            .execute()
        )
        messages = response.get("messages", [])
        total += len(messages)
        if return_ids:
            ids.extend(message.get("id") for message in messages if message.get("id"))
        page_token = response.get("nextPageToken")
        if not page_token:
            break

    return (total, ids) if return_ids else total


def estimate_messages(service, query):
    # Fast count using Gmail's estimate to keep chart loading snappy.
    response = (
        service.users()
        .messages()
        .list(userId="me", q=query, maxResults=1)
        .execute()
    )
    return response.get("resultSizeEstimate", 0)


@app.get("/api/gmail/stats")
def gmail_stats():
    # Return aggregate counts for the dashboard stat cards.
    user_email = (request.args.get("user") or "").strip()
    start_date = (request.args.get("start") or "").strip()
    end_date = (request.args.get("end") or "").strip()
    debug = (request.args.get("debug") or "").strip() == "1"
    tz_offset = request.args.get("tz", "")
    try:
        tz_offset_minutes = int(tz_offset)
    except ValueError:
        tz_offset_minutes = 0

    validation_error = validate_mailbox(user_email)
    if validation_error:
        return jsonify({"error": validation_error}), 400

    try:
        service = get_gmail_service(user_email)
        date_query = build_date_query(start_date, end_date, tz_offset_minutes)

        def with_date(base_query):
            return f"{base_query} {date_query}".strip()

        received_query = with_date("in:inbox")
        sent_query = with_date("in:sent")
        spam_query = with_date("in:spam")
        bounced_query = (
            "(from:mailer-daemon OR subject:(delivery status notification) OR "
            "subject:(delivery failure) OR subject:(undelivered mail returned)) "
            "in:inbox"
        )
        bounced_query = with_date(bounced_query)

        if debug:
            received, received_ids = count_messages(service, received_query, True)
            sent, sent_ids = count_messages(service, sent_query, True)
            spam, spam_ids = count_messages(service, spam_query, True)
            bounced, bounced_ids = count_messages(service, bounced_query, True)
        else:
            received = count_messages(service, received_query)
            sent = count_messages(service, sent_query)
            spam = count_messages(service, spam_query)
            bounced = count_messages(service, bounced_query)

        payload = {
            "received": received,
            "sent": sent,
            "spam": spam,
            "bounced": bounced,
        }

        if debug:
            payload["debug"] = {
                "queries": {
                    "received": received_query,
                    "sent": sent_query,
                    "spam": spam_query,
                    "bounced": bounced_query,
                },
                "messageIds": {
                    "received": received_ids,
                    "sent": sent_ids,
                    "spam": spam_ids,
                    "bounced": bounced_ids,
                },
            }

        return jsonify(payload)
    except HttpError as err:
        return jsonify({"error": "Gmail API error.", "details": str(err)}), 502
    except RuntimeError as err:
        return jsonify({"error": str(err)}), 500


def list_message_ids(service, query, limit):
    # Collect message IDs for the given query; limit can be None for full scans.
    ids = []
    page_token = None

    while True:
        max_results = 500 if not limit else min(500, limit - len(ids))
        if limit and max_results <= 0:
            break

        response = (
            service.users()
            .messages()
            .list(
                userId="me",
                q=query,
                maxResults=max_results,
                pageToken=page_token,
            )
            .execute()
        )
        ids.extend(
            message.get("id")
            for message in response.get("messages", [])
            if message.get("id")
        )
        page_token = response.get("nextPageToken")
        if not page_token:
            break
        if limit and len(ids) >= limit:
            break

    return ids


def extract_email_from_header(value):
    # Extract the email address from a From header string.
    match = re.search(r"<([^>]+)>", value or "")
    return (match.group(1) if match else value or "").strip()


def extract_emails_from_header(value):
    # Extract all email addresses from headers like "To".
    addresses = [addr.strip() for _, addr in getaddresses([value or ""]) if addr]
    return [addr.lower() for addr in addresses if addr]


def get_message_metadata(service, message_id, include_from=False):
    # Fetch internalDate (and From header when needed) for bucketing.
    fields = "id,internalDate"
    metadata_headers = []
    if include_from:
        fields += ",payload/headers"
        metadata_headers = ["From"]
    return (
        service.users()
        .messages()
        .get(
            userId="me",
            id=message_id,
            format="metadata",
            metadataHeaders=metadata_headers,
            fields=fields,
        )
        .execute()
    )


def get_message_headers(service, message_id, header_names):
    # Fetch only the requested headers for a message.
    return (
        service.users()
        .messages()
        .get(
            userId="me",
            id=message_id,
            format="metadata",
            metadataHeaders=header_names,
            fields="id,payload/headers",
        )
        .execute()
    )


def local_date_from_epoch(epoch_ms, tz_offset_minutes):
    # Convert a UTC epoch ms to a local date.
    utc_dt = datetime.fromtimestamp(epoch_ms / 1000, tz=timezone.utc)
    local_dt = utc_dt - timedelta(minutes=tz_offset_minutes)
    return local_dt.date()


def add_months(base_date, months):
    # Move forward by N months, keeping the day at 1.
    month_index = base_date.month - 1 + months
    year = base_date.year + month_index // 12
    month = month_index % 12 + 1
    return date(year, month, 1)


def end_of_month(base_date):
    # Get the last day of the month for the given date.
    first_next = add_months(base_date.replace(day=1), 1)
    return first_next - timedelta(days=1)


def build_bucket_ranges(start_date, end_date, interval):
    # Build bucket ranges and labels for charting.
    days_span = (end_date - start_date).days + 1
    buckets = []

    if interval == "weekly":
        unit = "day"
        bucket_count = days_span
    elif interval == "monthly":
        unit = "week"
        bucket_count = max(1, math.ceil(days_span / 7))
    elif interval == "yearly":
        unit = "month"
        bucket_count = (
            (end_date.year - start_date.year) * 12
            + end_date.month
            - start_date.month
            + 1
        )
    else:
        # Custom range: choose bucket size based on span length.
        if days_span <= 31:
            unit = "day"
            bucket_count = days_span
        elif days_span <= 180:
            unit = "week"
            bucket_count = max(1, math.ceil(days_span / 7))
        else:
            unit = "month"
            bucket_count = (
                (end_date.year - start_date.year) * 12
                + end_date.month
                - start_date.month
                + 1
            )

    for idx in range(bucket_count):
        if unit == "day":
            start = start_date + timedelta(days=idx)
            end = start
            label = start.strftime("%b %d")
        elif unit == "week":
            start = start_date + timedelta(days=idx * 7)
            end = min(start + timedelta(days=6), end_date)
            label = f"Week {idx + 1}"
        else:
            start = add_months(start_date.replace(day=1), idx)
            end = min(end_of_month(start), end_date)
            label = start.strftime("%b")

        if start > end_date:
            break

        buckets.append({"label": label, "start": start, "end": end})

    return buckets


@app.get("/api/gmail/performance")
def gmail_performance():
    # Return per-email send/receive counts for the selected range.
    user_email = (request.args.get("user") or "").strip()
    start_date = (request.args.get("start") or "").strip()
    end_date = (request.args.get("end") or "").strip()
    tz_offset = request.args.get("tz", "")
    max_messages = request.args.get("limit", "0")

    validation_error = validate_mailbox(user_email)
    if validation_error:
        return jsonify({"error": validation_error}), 400

    try:
        tz_offset_minutes = int(tz_offset)
    except ValueError:
        tz_offset_minutes = 0

    try:
        limit_value = int(max_messages)
    except ValueError:
        limit_value = 0

    if limit_value <= 0:
        limit = None
    else:
        limit = max(200, min(limit_value, 20000))

    try:
        service = get_gmail_service(user_email)
        date_query = build_date_query(start_date, end_date, tz_offset_minutes)
        inbox_query = f"in:inbox {date_query}".strip()
        sent_query = f"in:sent {date_query}".strip()

        inbox_ids = list_message_ids(service, inbox_query, limit)
        sent_ids = list_message_ids(service, sent_query, limit)

        received_counts = {}
        for message_id in inbox_ids:
            detail = get_message_headers(service, message_id, ["From"])
            headers = detail.get("payload", {}).get("headers", [])
            from_header = next(
                (h.get("value") for h in headers if h.get("name") == "From"), ""
            )
            sender = extract_email_from_header(from_header).lower()
            if sender:
                received_counts[sender] = received_counts.get(sender, 0) + 1

        sent_counts = {}
        for message_id in sent_ids:
            detail = get_message_headers(service, message_id, ["To"])
            headers = detail.get("payload", {}).get("headers", [])
            to_header = next(
                (h.get("value") for h in headers if h.get("name") == "To"), ""
            )
            for recipient in extract_emails_from_header(to_header):
                sent_counts[recipient] = sent_counts.get(recipient, 0) + 1

        combined = {}
        for email, count in received_counts.items():
            combined[email] = {"email": email, "sent": 0, "received": count}
        for email, count in sent_counts.items():
            combined.setdefault(email, {"email": email, "sent": 0, "received": 0})
            combined[email]["sent"] = count

        rows = sorted(
            combined.values(),
            key=lambda row: (row["received"] + row["sent"]),
            reverse=True,
        )

        return jsonify({"rows": rows})
    except HttpError as err:
        return jsonify({"error": "Gmail API error.", "details": str(err)}), 502
    except RuntimeError as err:
        return jsonify({"error": str(err)}), 500


@app.get("/api/gmail/charts")
def gmail_charts():
    # Return chart buckets for line/bar and top senders for pie.
    user_email = (request.args.get("user") or "").strip()
    interval = (request.args.get("interval") or "weekly").strip()
    start_date = (request.args.get("start") or "").strip()
    end_date = (request.args.get("end") or "").strip()
    tz_offset = request.args.get("tz", "")
    max_messages = request.args.get("limit", "0")

    validation_error = validate_mailbox(user_email)
    if validation_error:
        return jsonify({"error": validation_error}), 400

    try:
        tz_offset_minutes = int(tz_offset)
    except ValueError:
        tz_offset_minutes = 0

    try:
        limit_value = int(max_messages)
    except ValueError:
        limit_value = 0

    if limit_value <= 0:
        limit = None
    else:
        limit = max(200, min(limit_value, 20000))

    local_now = datetime.now(timezone.utc) - timedelta(minutes=tz_offset_minutes)

    # Use the provided date range for all intervals; the interval only changes bucketing.
    if start_date:
        start_date_obj = datetime.strptime(start_date, "%Y-%m-%d").date()
    else:
        start_date_obj = local_now.date() - timedelta(days=6)
    if end_date:
        end_date_obj = datetime.strptime(end_date, "%Y-%m-%d").date()
    else:
        end_date_obj = local_now.date()

    start_date_str = start_date_obj.strftime("%Y-%m-%d")
    end_date_str = end_date_obj.strftime("%Y-%m-%d")
    date_query = build_date_query(start_date_str, end_date_str, tz_offset_minutes)

    try:
        service = get_gmail_service(user_email)
        inbox_query = f"in:inbox {date_query}".strip()
        sent_query = f"in:sent {date_query}".strip()

        buckets = []
        for bucket in build_bucket_ranges(start_date_obj, end_date_obj, interval):
            bucket_query = build_date_query(
                bucket["start"].strftime("%Y-%m-%d"),
                bucket["end"].strftime("%Y-%m-%d"),
                tz_offset_minutes,
            )
            # Use exact counts so chart totals match the dashboard stats.
            received_count = count_messages(
                service, f"in:inbox {bucket_query}".strip()
            )
            sent_count = count_messages(service, f"in:sent {bucket_query}".strip())
            buckets.append(
                {
                    "label": bucket["label"],
                    "received": received_count,
                    "sent": sent_count,
                }
            )

        inbox_ids = list_message_ids(service, inbox_query, limit)

        sender_counts = {}
        for message_id in inbox_ids:
            detail = get_message_metadata(service, message_id, include_from=True)
            headers = detail.get("payload", {}).get("headers", [])
            from_header = next(
                (h.get("value") for h in headers if h.get("name") == "From"), ""
            )
            sender = extract_email_from_header(from_header)
            if sender:
                sender_counts[sender] = sender_counts.get(sender, 0) + 1

        pie = [
            {"name": sender, "value": count}
            for sender, count in sorted(
                sender_counts.items(), key=lambda item: item[1], reverse=True
            )
        ]

        return jsonify(
            {
                "range": {
                    "interval": interval,
                    "start": start_date_str,
                    "end": end_date_str,
                },
                "line": buckets,
                "bar": buckets,
                "pie": pie,
            }
        )
    except HttpError as err:
        return jsonify({"error": "Gmail API error.", "details": str(err)}), 502
    except RuntimeError as err:
        return jsonify({"error": str(err)}), 500


@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_react(path):
    # Serve the React build for the root and SPA routes.
    if BUILD_DIR.exists():
        file_path = BUILD_DIR / path
        if path and file_path.exists():
            return send_from_directory(BUILD_DIR, path)
        return send_from_directory(BUILD_DIR, "index.html")
    return Response("React build not found.", status=404)


if __name__ == "__main__":
    # Run the API locally on port 5000.
    app.run(debug=True, port=5000)
