import { Link, useNavigate } from "react-router-dom";

function Navbar() {
  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  return (
    <nav className="navbar">
      <Link to="/" className="logo">
        Skill<span>Hub</span>
      </Link>

      <div className="nav-links">
        <Link to="/">Home</Link>

        {token && (
          <>
            <Link to="/dashboard">Dashboard</Link>
            <Link to="/skills">Skills</Link>
            <Link to="/requests">Requests</Link>
            <Link to="/chat">Chat</Link>
            <Link to="/notifications">Notifications</Link>
          </>
        )}

        {!token && (
          <>
            <Link to="/login">Login</Link>
            <Link to="/register">Register</Link>
          </>
        )}
      </div>

      <div className="nav-user">
        {token ? (
          <>
            <span>👤 {user.name || "User"}</span>
            <button onClick={logout}>Logout</button>
          </>
        ) : null}
      </div>
    </nav>
  );
}

export default Navbar;