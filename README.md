# React Email Dashboard 2

A React + Flask dashboard for Gmail Workspace mailboxes using domain-wide delegation, with email management, stats, charts, and message details.

## Purpose
Provide a centralized dashboard for Workspace mailboxes so admins can track inbox/sent/spam/bounce metrics, search mail, and review sender performance.

## Features
- Demo login flow and mailbox management (add/remove).
- Dashboard stats for inbox, sent, spam, and bounced emails.
- Search with filters, date range, and tab selection.
- Charts (line, bar, pie) for volume trends and sender share.
- Email performance table with pagination, export, and details.
- Message viewer with attachments, reply/forward, and delete flow.

## Tech Stack
- Frontend: React (Create React App)
- Backend: Flask (Python)
- Google APIs: Gmail API with domain-wide delegation
- Charts: Recharts

## Folder Structure
```
React-Email-Dashboard-2/
  client/            # React app
  server/            # Flask API
  README.md
```

## Backend Setup (Flask API)
1. Open a terminal and go to the server folder:
   - `cd server`
2. Create and activate a virtual environment:
   - Windows (PowerShell):
     - `python -m venv .venv`
     - `.\.venv\Scripts\Activate.ps1`
   - macOS/Linux:
     - `python3 -m venv .venv`
     - `source .venv/bin/activate`
3. Install dependencies:
   - `pip install -r requirements.txt`
4. Add your service account JSON:
   - Place the file at `server/workspace_service_account.json`
   - or set `GMAIL_SERVICE_ACCOUNT_FILE` to a custom path
5. (Optional) Update demo login values in `server/config.py`.
6. Start the API:
   - `python app.py`

The API runs on `http://localhost:5000`.

## Frontend Setup (React)
1. Open a new terminal and go to the client folder:
   - `cd client`
2. Install dependencies:
   - `npm install`
3. Start the dev server:
   - `npm start`

The client runs on `http://localhost:3000`.

## Gmail Workspace Configuration
1. Enable domain-wide delegation for the service account.
2. Grant these OAuth scopes in the Admin console:
   - `https://www.googleapis.com/auth/gmail.readonly`
   - `https://www.googleapis.com/auth/gmail.modify`
   - `https://www.googleapis.com/auth/gmail.send`

## Usage
1. Open the client in a browser.
2. Log in with the demo credentials (default: `admin` / `admin`).
3. Add workspace email IDs in the Emails page.
4. Click **Sign In** to open the Dashboard for that mailbox.
5. Use the date range and filters to refine stats, charts, and tables.

## Notes
- Added emails are stored in `server/emails.json`.
- `server/config.py` and `server/workspace_service_account.json` are ignored by git.
- API calls are hardcoded to `https://emailhub.ttwindia.com/api` in:
  - `client/src/components/login/Login.jsx`
  - `client/src/components/emails/Emails.jsx`
  - `client/src/components/dashboard/Dashboard.jsx`
  Change these if you run locally.

## Troubleshooting
- If the API cannot find the service account file, set `GMAIL_SERVICE_ACCOUNT_FILE` or confirm the JSON is in `server/`.
- If the client cannot reach the API, confirm `app.py` is running on port 5000 and the API base URL matches your environment.
- If Gmail API calls fail, confirm the domain-wide delegation scopes are authorized.
