import { useState } from "react";
import axios from "axios";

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
    <div className="admin-login-page">
      <div className="admin-login-card">
        <h1>SkillHub Admin Login</h1>

        <p>Sign in to access the admin dashboard.</p>

        <form onSubmit={handleLogin}>
          <label>Admin Name</label>

          <input
            type="text"
            placeholder="Enter admin name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <label>Email</label>

          <input
            type="email"
            placeholder="Enter admin email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <label>Password</label>

          <div className="password-input-wrap">
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Enter admin password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              className="password-visibility-button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>

          <button type="submit" disabled={loading}>
            {loading ? "Signing in..." : "Login as Admin"}
          </button>
        </form>

        {message && (
          <p className="admin-message" role="alert">
            {message}
          </p>
        )}
      </div>
    </div>
  );
}

export default AdminLogin;