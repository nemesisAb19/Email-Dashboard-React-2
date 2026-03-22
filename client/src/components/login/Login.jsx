import { useEffect, useState } from "react";
import "./login.css";

const API_BASE_URL = "https://emailhub.ttwindia.com/api";

const Login = ({ onLoginSuccess }) => {
  const [isActive, setIsActive] = useState(false);
  const [credentials, setCredentials] = useState({
    username: "",
    password: "",
  });
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const existingScript = document.querySelector("script[data-boxicons]");
    if (existingScript) {
      return;
    }

    // Load the icon web component only once.
    const script = document.createElement("script");
    script.src = "https://unpkg.com/boxicons@2.1.4/dist/boxicons.js";
    script.defer = true;
    script.setAttribute("data-boxicons", "true");
    document.body.appendChild(script);
  }, []);

  const handleSignUpClick = (event) => {
    event.preventDefault();
    setIsActive(true);
  };

  const handleSignInClick = (event) => {
    event.preventDefault();
    setIsActive(false);
  };

  const handleInputChange = (event) => {
    const { name, value } = event.target;
    setCredentials((prev) => ({ ...prev, [name]: value }));
    if (errorMessage) {
      setErrorMessage("");
    }
  };

  const handleLoginSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      // Send the credentials to the backend for validation.
      const response = await fetch(`${API_BASE_URL}/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(credentials),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.ok) {
        setErrorMessage(data.message || "Wrong credentials. Try admin / admin.");
        return;
      }

      // Notify the parent to swap to the Emails screen.
      onLoginSuccess?.();
    } catch (error) {
      setErrorMessage("Unable to reach the server. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <div className={`container${isActive ? " active" : ""}`}>
        <div className="curved-shape"></div>
        <div className="curved-shape2"></div>
        <div className="form-box Login">
          <h2 className="animation" style={{ "--D": 0, "--S": 21 }}>
            Login
          </h2>
          <form action="#" onSubmit={handleLoginSubmit}>
            <div className="input-box animation" style={{ "--D": 1, "--S": 22 }}>
              <input
                type="text"
                name="username"
                value={credentials.username}
                onChange={handleInputChange}
                required
              />
              <label>Username</label>
              <box-icon type="solid" name="user"></box-icon>
            </div>

            <div className="input-box animation" style={{ "--D": 2, "--S": 23 }}>
              <input
                type="password"
                name="password"
                value={credentials.password}
                onChange={handleInputChange}
                required
              />
              <label>Password</label>
              <box-icon name="lock-alt" type="solid"></box-icon>
            </div>

            {errorMessage ? (
              <p className="error-text animation" style={{ "--D": 3, "--S": 24 }}>
                {errorMessage}
              </p>
            ) : null}

            <div className="input-box animation" style={{ "--D": 3, "--S": 24 }}>
              <button className="btn" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Logging in..." : "Login"}
              </button>
            </div>

            <div className="regi-link animation" style={{ "--D": 4, "--S": 25 }}>
              <p>
                Don't have an account? <br />{" "}
                <a href="#" className="SignUpLink" onClick={handleSignUpClick}>
                  Sign Up
                </a>
              </p>
            </div>
          </form>
        </div>

        <div className="info-content Login">
          <h2 className="animation" style={{ "--D": 0, "--S": 20 }}>
            WELCOME BACK!
          </h2>
          <p className="animation" style={{ "--D": 1, "--S": 21 }}>
            We are happy to have you with us again. If you need anything, we are
            here to help.
          </p>
        </div>

        <div className="form-box Register">
          <h2 className="animation" style={{ "--li": 17, "--S": 0 }}>
            Register
          </h2>
          <form action="#">
            <div className="input-box animation" style={{ "--li": 18, "--S": 1 }}>
              <input type="text" required />
              <label>Username</label>
              <box-icon type="solid" name="user"></box-icon>
            </div>

            <div className="input-box animation" style={{ "--li": 19, "--S": 2 }}>
              <input type="email" required />
              <label>Email</label>
              <box-icon name="envelope" type="solid"></box-icon>
            </div>

            <div className="input-box animation" style={{ "--li": 19, "--S": 3 }}>
              <input type="password" required />
              <label>Password</label>
              <box-icon name="lock-alt" type="solid"></box-icon>
            </div>

            <div className="input-box animation" style={{ "--li": 20, "--S": 4 }}>
              <button className="btn" type="submit">
                Register
              </button>
            </div>

            <div className="regi-link animation" style={{ "--li": 21, "--S": 5 }}>
              <p>
                Don't have an account? <br />{" "}
                <a href="#" className="SignInLink" onClick={handleSignInClick}>
                  Sign In
                </a>
              </p>
            </div>
          </form>
        </div>

        <div className="info-content Register">
          <h2 className="animation" style={{ "--li": 17, "--S": 0 }}>
            WELCOME!
          </h2>
          <p className="animation" style={{ "--li": 18, "--S": 1 }}>
            We're delighted to have you here. If you need any assistance, feel
            free to reach out.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
