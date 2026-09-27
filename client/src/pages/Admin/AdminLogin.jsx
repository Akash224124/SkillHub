import { useState } from "react";
import axios from "axios";

function AdminLogin() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();

    try {
      const response = await axios.post(
        "http://localhost:5000/api/admin/login",
        {
          name,
          email,
          password,
        }
      );

      localStorage.setItem("adminToken", response.data.token);

      setMessage("Admin login successful!");

      window.location.href = "/admin/dashboard";
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
          "Admin login failed"
      );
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

          <input
            type="password"
            placeholder="Enter admin password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <button type="submit">
            Login as Admin
          </button>
        </form>

        {message && (
          <p className="admin-message">
            {message}
          </p>
        )}
      </div>
    </div>
  );
}

export default AdminLogin;