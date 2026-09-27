function AdminDashboard() {
  const logout = () => {
    localStorage.removeItem("adminToken");
    window.location.href = "/admin/login";
  };

  return (
    <div className="admin-page">
      <div className="admin-container">

        <div className="admin-title">
          <h1>SkillHub Admin Dashboard</h1>
          <p>Welcome back, Admin 👋</p>
        </div>

        <div className="admin-card-grid">

          <div className="admin-card">
            <h3>👥 Users</h3>
            <p className="admin-card-number">Manage</p>

            <button
              className="admin-button"
              onClick={() => {
                window.location.href = "/admin/users";
              }}
            >
              Manage Users →
            </button>
          </div>

          <div className="admin-card">
            <h3>📩 Requests</h3>
            <p className="admin-card-number">Manage</p>

            <button
              className="admin-button"
              onClick={() => {
                window.location.href = "/admin/requests";
              }}
            >
              Manage Requests →
            </button>
          </div>

          <div className="admin-card">
            <h3>📊 Statistics</h3>
            <p className="admin-card-number">View</p>

            <button
              className="admin-button"
              onClick={() => {
                window.location.href = "/admin/statistics";
              }}
            >
              View Statistics →
            </button>
          </div>

        </div>

        <button
          className="admin-delete-button"
          onClick={logout}
        >
          Logout
        </button>

      </div>
    </div>
  );
}

export default AdminDashboard;