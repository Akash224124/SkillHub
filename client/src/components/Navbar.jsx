import { useState, useRef, useEffect } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";


function Navbar() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const token = localStorage.getItem("token") || localStorage.getItem("adminToken");
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const isAdminArea = pathname.startsWith("/admin");
  const isAdmin = Boolean(localStorage.getItem("adminToken")) && user.role === "admin";
  const showNavigationToggle = !isAdminArea || isAdmin;
  const hideNavbar = pathname === "/admin/login";

  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const profileRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target)
      ) {
        setProfileMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("adminToken");
    localStorage.removeItem("user");
    window.location.href = isAdminArea ? "/admin/login" : "/login";
  };

  const closeMenus = () => {
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
  };

  if (hideNavbar) return null;

  return (
    <nav className="navbar">
      <Link to="/" className="logo" onClick={closeMenus}>
        <img
          className="navbar-logo-image"
          src="/image/skillhub-logo.png"
          alt="SkillHub logo"
        />
        <span className="logo-text"><span></span></span>
      </Link>
    
      {showNavigationToggle && (
        <button
          type="button"
          className={`nav-menu-toggle ${mobileMenuOpen ? "open" : ""}`}
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileMenuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMobileMenuOpen((isOpen) => !isOpen)}
        >
          <span />
          <span />
          <span />
        </button>
      )}

      <div
        className={`nav-links ${mobileMenuOpen ? "mobile-open" : ""}`}
        id="primary-navigation"
        aria-label="Primary navigation"
      >
        {isAdminArea ? (
          isAdmin && (
            <>
              
            </>
          )
        ) : (
          <>
            <NavLink to="/" end onClick={closeMenus}>Home</NavLink>
            {token ? (
              <>
                <NavLink to="/dashboard" onClick={closeMenus}>Dashboard</NavLink>
                <NavLink to="/skills" onClick={closeMenus}>Find Teachers</NavLink>
                <NavLink to="/smart-matches" onClick={closeMenus}>Smart Matches</NavLink>
                <NavLink to="/requests" onClick={closeMenus}>Requests</NavLink>
                <NavLink to="/chat" onClick={closeMenus}>Chat</NavLink>
                <NavLink to="/notifications" onClick={closeMenus}>Notifications</NavLink>
                <NavLink to="/learning-goals" onClick={closeMenus}>My Learning</NavLink>
                <NavLink to="/bookings" onClick={closeMenus}>Bookings</NavLink>
                <NavLink to="/certificates" onClick={closeMenus}>My Certificates</NavLink>
                
                
                {isAdmin && (
                  <NavLink to="/admin/dashboard" onClick={closeMenus}>Admin</NavLink>
                )}
              </>
            ) : (
              <>
                <NavLink to="/login" onClick={closeMenus}>Login</NavLink>
                <NavLink to="/register" onClick={closeMenus}>Register</NavLink>
              </>
            )}
          </>
        )}
      </div>

      <div className="nav-user">
        {token && isAdminArea && isAdmin ? (
          <div className="profile-menu-container" ref={profileRef}>
            <button
              type="button"
              className="profile-icon-button"
              onClick={() => setProfileMenuOpen(!profileMenuOpen)}
              aria-expanded={profileMenuOpen}
              aria-label="Open administrator menu"
            >
              <span className="profile-icon">👤</span>
              <span>{user.name || "Admin"}</span>
            </button>

            {profileMenuOpen && (
              <div className="profile-dropdown">
                <div className="profile-dropdown-heading">
                  {user.name || "Admin"}
                </div>
                <button type="button" onClick={logout}>Sign out</button>
              </div>
            )}
          </div>
        ) : token && !isAdminArea && (
          <div className="profile-menu-container" ref={profileRef}>
            <button
              type="button"
              className="profile-icon-button"
              onClick={() => setProfileMenuOpen(!profileMenuOpen)}
              aria-expanded={profileMenuOpen}
              aria-label="Open profile menu"
            >
              <span className="profile-icon">👤</span>
              <span>{user.name || "User"}</span>
              
            </button>

            {profileMenuOpen && (
              <div className="profile-dropdown">
                <div className="profile-dropdown-heading">
                  {user.name || "User"}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    closeMenus();
                    navigate("/profile");
                  }}
                >
                  👤 View Profile
                </button>

                <button
                  type="button"
                  onClick={() => {
                    closeMenus();
                    navigate("/edit-profile");
                  }}
                >
                  ✏️ Edit Profile
                </button>

                <button type="button" onClick={logout}>
                  🚪 Logout
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}

export default Navbar;
