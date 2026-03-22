import { useEffect, useState } from "react";
import "./emails.css";

const API_BASE_URL = "https://emailhub.ttwindia.com/api";

const Emails = ({
  onLogout = () => {},
  onSignInMailbox = () => {},
  isLightMode,
  onToggleTheme,
}) => {
  // Default to saved theme choice, otherwise fall back to system preference.
  const [localLightMode, setLocalLightMode] = useState(() => {
    if (typeof window === "undefined") {
      return false;
    }
    const savedTheme = window.localStorage.getItem("themeMode");
    if (savedTheme === "light") {
      return true;
    }
    if (savedTheme === "dark") {
      return false;
    }
    return !window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  // Track the input value and server-driven email list.
  const [emailInput, setEmailInput] = useState("");
  const [emails, setEmails] = useState([]);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [removingEmail, setRemovingEmail] = useState("");
  const [signingInEmail, setSigningInEmail] = useState("");
  const [selectedEmail, setSelectedEmail] = useState("");
  const [summary, setSummary] = useState(null);
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);

  const isThemeControlled = typeof isLightMode === "boolean";
  const resolvedLightMode = isThemeControlled ? isLightMode : localLightMode;

  useEffect(() => {
    // Keep the HTML root class in sync for the theme switch styles.
    const root = document.documentElement;
    root.classList.toggle("light", resolvedLightMode);
    root.classList.toggle("dark", !resolvedLightMode);

    return () => {
      root.classList.remove("light", "dark");
    };
  }, [resolvedLightMode]);

  useEffect(() => {
    // Persist the theme locally so reloads keep the same mode.
    window.localStorage.setItem(
      "themeMode",
      resolvedLightMode ? "light" : "dark"
    );
  }, [resolvedLightMode]);

  useEffect(() => {
    // Fetch saved emails once when the dashboard loads.
    const fetchEmails = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/emails`);
        const data = await response.json();
        if (response.ok) {
          setEmails(data.emails || []);
        } else {
          setError(data.error || "Unable to load saved emails.");
        }
      } catch (err) {
        setError("Unable to reach the server. Please try again.");
      }
    };

    fetchEmails();
  }, []);

  const handleAddEmail = () => {
    const value = emailInput.trim();
    if (!value) {
      setError("Please enter an email ID.");
      return;
    }
    if (isSaving) return;

    setIsSaving(true);
    setError("");

    // Persist the new email to emails.json via the backend.
    fetch(`${API_BASE_URL}/emails`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: value }),
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Failed to add email.");
        }
        setEmails(data.emails || []);
        setEmailInput("");
      })
      .catch((err) => setError(err.message || "Unexpected error occurred."))
      .finally(() => setIsSaving(false));
  };

  const handleRemoveEmail = (email) => {
    setRemovingEmail(email);

    // Delete the email entry from emails.json through the backend.
    fetch(`${API_BASE_URL}/emails`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Failed to remove email.");
        }
        setEmails(data.emails || []);
      })
      .catch((err) => setError(err.message || "Unexpected error occurred."))
      .finally(() => setRemovingEmail(""));
  };

  const handleSignInMailbox = async (email) => {
    setSigningInEmail(email);
    setIsLoadingSummary(true);
    setError("");
    setSummary(null);

    try {
      // Ask the backend to fetch Gmail stats using domain-wide delegation.
      const response = await fetch(
        `${API_BASE_URL}/gmail/summary?user=${encodeURIComponent(email)}`
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to load mailbox summary.");
      }

      setSelectedEmail(email);
      setSummary(data);
      onSignInMailbox?.(email);
    } catch (err) {
      setError(err.message || "Unexpected error occurred.");
    } finally {
      setIsLoadingSummary(false);
      setSigningInEmail("");
    }
  };

  const handleThemeToggle = () => {
    const nextMode = !resolvedLightMode;

    // Notify the parent when available, while keeping a local fallback.
    if (typeof onToggleTheme === "function") {
      onToggleTheme(nextMode);
    }
    if (!isThemeControlled) {
      setLocalLightMode(nextMode);
    }
  };

  return (
    <section
      className={`dashboard-shell ${resolvedLightMode ? "light" : "dark"}`}
    >
      <nav className="dashboard-nav">
        <div className="nav-title">EMAIL DASHBOARD</div>
        <div className="nav-actions">
          {/* Theme switch UI for light/dark mode. */}
          <div className="theme-switch">
            <input
              type="checkbox"
              className="checkbox"
              id="theme-toggle"
              checked={!resolvedLightMode}
              onChange={handleThemeToggle}
              aria-label="Toggle dark mode"
            />
            <label htmlFor="theme-toggle" className="label">
              <svg
                className="moon"
                width="24"
                height="24"
                strokeWidth="1.5"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M3 11.5066C3 16.7497 7.25034 21 12.4934 21C16.2209 21 19.4466 18.8518 21 15.7259C12.4934 15.7259 8.27411 11.5066 8.27411 3C5.14821 4.55344 3 7.77915 3 11.5066Z"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <svg
                className="sun"
                width="24"
                height="24"
                strokeWidth="1.5"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M12 18C15.3137 18 18 15.3137 18 12C18 8.68629 15.3137 6 12 6C8.68629 6 6 8.68629 6 12C6 15.3137 8.68629 18 12 18Z"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M22 12L23 12"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M12 2V1"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M12 23V22"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M20 20L19 19"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M20 4L19 5"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M4 20L5 19"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M4 4L5 5"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M1 12L2 12"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <div className="ball"></div>
            </label>
          </div>
          <button className="nav-btn" onClick={onLogout}>
            Logout
          </button>
        </div>
      </nav>

      <div className="dashboard-toolbar">
        <div className="search-box">
          {/* Material Symbols icon (loaded via CSS import). */}
          <span className="material-symbols-rounded">search</span>
          <input
            type="text"
            placeholder="Search by Email ID"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
          />
        </div>

        <button
          className="primary-btn"
          onClick={handleAddEmail}
          disabled={isSaving}
        >
          {isSaving ? "Adding..." : "Add"}
        </button>
      </div>
      {error && <p className="toolbar-error">{error}</p>}

      {emails.length > 0 && (
        <ul className="email-list">
          {emails.map((email) => (
            <li key={email}>
              <span>{email}</span>
              <div className="email-actions">
                <button
                  className="ghost-btn"
                  disabled={!!signingInEmail}
                  onClick={() => handleSignInMailbox(email)}
                >
                  {signingInEmail === email ? "Signing..." : "Sign In"}
                </button>
                {signingInEmail === email && <span className="inline-loader" />}
                <button
                  className="ghost-btn danger"
                  onClick={() => handleRemoveEmail(email)}
                  disabled={removingEmail === email}
                >
                  {removingEmail === email ? "Removing..." : "Remove"}
                </button>
                {removingEmail === email && (
                  <span className="inline-loader right" />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {isLoadingSummary && (
        <p className="toolbar-error">Loading mailbox summary...</p>
      )}

      {summary && (
        <div className="mailbox-summary">
          <h2>Mailbox Summary</h2>
          <p className="summary-subtitle">Active mailbox: {selectedEmail}</p>
          <div className="summary-grid">
            <div className="summary-card">
              <span>Inbox total</span>
              <strong>{summary.labels?.INBOX?.messagesTotal ?? 0}</strong>
            </div>
            <div className="summary-card">
              <span>Inbox unread</span>
              <strong>{summary.labels?.INBOX?.messagesUnread ?? 0}</strong>
            </div>
            <div className="summary-card">
              <span>Sent</span>
              <strong>{summary.labels?.SENT?.messagesTotal ?? 0}</strong>
            </div>
            <div className="summary-card">
              <span>Drafts</span>
              <strong>{summary.labels?.DRAFT?.messagesTotal ?? 0}</strong>
            </div>
            <div className="summary-card">
              <span>Spam</span>
              <strong>{summary.labels?.SPAM?.messagesTotal ?? 0}</strong>
            </div>
            <div className="summary-card">
              <span>Trash</span>
              <strong>{summary.labels?.TRASH?.messagesTotal ?? 0}</strong>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default Emails;
