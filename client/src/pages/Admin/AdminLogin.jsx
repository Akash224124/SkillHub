import { useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";

function AdminLogin() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      const response = await axios.post(
        "http://localhost:5000/api/admin/login",
        {
          name,
          email,
          password,
        },
      );

      if (
        !response.data?.token ||
        response.data.admin?.role !== "admin" ||
        !response.data.admin?.id
      ) {
        setMessage("The server returned an incomplete admin login response. Please try again.");
        return;
      }

      localStorage.setItem("adminToken", response.data.token);
      localStorage.setItem("token", response.data.token);
      localStorage.setItem("user", JSON.stringify(response.data.admin));

      window.location.href = "/admin/dashboard";
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
          "Could not reach the SkillHub server. Check that the backend is running and try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="admin-login-page">
      <div className="admin-login-layout">
        <section className="admin-login-intro" aria-label="SkillHub administration">
          <div className="admin-login-brand">
            <span className="admin-login-brand-mark" aria-hidden="true">S</span>
            <span className="admin-login-brand-name">SkillHub</span>
          </div>

          <div className="admin-login-intro-copy">
            <p className="admin-login-eyebrow">
              <span aria-hidden="true" />
              ADMINISTRATOR PORTAL
            </p>
            <h1>Make room for better learning.</h1>
            <p>
              A clear view of your community, so you can keep learning moving
              forward.
            </p>
          </div>

          <div className="admin-login-trust">
            <span className="admin-login-trust-icon" aria-hidden="true">✓</span>
            <span>Secure access for SkillHub administrators</span>
          </div>
          <div className="admin-login-orbit admin-login-orbit-large" aria-hidden="true" />
          <div className="admin-login-orbit admin-login-orbit-small" aria-hidden="true" />
        </section>

        <section className="admin-login-card" aria-labelledby="admin-login-title">
          <div className="admin-login-card-heading">
            <p className="admin-login-card-eyebrow">ADMIN SIGN IN</p>
            <h2 id="admin-login-title">Welcome back</h2>
            <p>Sign in with your administrator account to continue.</p>
          </div>

          <form className="admin-login-form" onSubmit={handleLogin}>
            <label htmlFor="admin-name">Admin name</label>
            <input
              id="admin-name"
              className="admin-login-input"
              type="text"
              placeholder="Enter admin name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="username"
              required
            />

            <label htmlFor="admin-email">Email address</label>
            <input
              id="admin-email"
              className="admin-login-input"
              type="email"
              placeholder="Enter admin email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />

            <label htmlFor="admin-password">Password</label>
            <div className="admin-login-password-wrap">
              <input
                id="admin-password"
                className="admin-login-input"
                type={showPassword ? "text" : "password"}
                placeholder="Enter admin password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="admin-login-password-toggle"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>

            <button
              className="admin-login-submit"
              type="submit"
              disabled={loading}
            >
              {loading ? "Signing in..." : "Login as Admin"}
              {!loading && <span aria-hidden="true">→</span>}
            </button>
          </form>

          {message && (
            <p className="admin-login-message" role="alert">
              {message}
            </p>
          )}
          <p className="admin-login-secure-note">
            <span aria-hidden="true">▣</span>
            Your administrator session is protected.
          </p>
          <p className="admin-login-member-link">
            Not an admin? <Link to="/login">Go to member login</Link>
          </p>
        </section>
      </div>
    </main>
  );
}

export default AdminLogin;