import { useEffect, useState } from "react";
import Dashboard from "./components/dashboard/Dashboard";
import Emails from "./components/emails/Emails";
import Login from "./components/login/Login";

const App = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    // Persist auth choice so refresh keeps the same screen.
    return window.localStorage.getItem("isAuthenticated") === "true";
  });
  const [currentView, setCurrentView] = useState(() => {
    // Remember which page was open before reload.
    return window.localStorage.getItem("currentView") || "emails";
  });
  const [selectedEmail, setSelectedEmail] = useState(() => {
    // Cache the active mailbox for the dashboard header.
    return window.localStorage.getItem("selectedEmail") || "";
  });

  useEffect(() => {
    if (!isAuthenticated) {
      // Reset view state after logout.
      setCurrentView("emails");
      setSelectedEmail("");
    }
  }, [isAuthenticated]);

  const handleLoginSuccess = () => {
    // Simple client-side gate until a real auth API is added.
    setIsAuthenticated(true);
    window.localStorage.setItem("isAuthenticated", "true");
    setCurrentView("emails");
    window.localStorage.setItem("currentView", "emails");
  };

  const handleLogout = () => {
    // Clear the saved auth state on logout.
    setIsAuthenticated(false);
    window.localStorage.setItem("isAuthenticated", "false");
    setCurrentView("emails");
    window.localStorage.setItem("currentView", "emails");
    setSelectedEmail("");
    window.localStorage.removeItem("selectedEmail");
  };

  const handleSignInMailbox = (email) => {
    // Move into the dashboard when a mailbox is selected.
    setSelectedEmail(email);
    window.localStorage.setItem("selectedEmail", email);
    setCurrentView("dashboard");
    window.localStorage.setItem("currentView", "dashboard");
  };

  const handleDashboardSignOut = () => {
    // Return to the mailbox list without logging out.
    setCurrentView("emails");
    window.localStorage.setItem("currentView", "emails");
    setSelectedEmail("");
    window.localStorage.removeItem("selectedEmail");
  };

  if (!isAuthenticated) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  if (currentView === "dashboard" && selectedEmail) {
    return (
      <Dashboard
        emailId={selectedEmail}
        onSignOut={handleDashboardSignOut}
      />
    );
  }

  return (
    <Emails onLogout={handleLogout} onSignInMailbox={handleSignInMailbox} />
  );
};

export default App;
