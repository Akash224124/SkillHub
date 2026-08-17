import { useEffect } from "react";
function AdminDashboard() {
  return (
    <div>
      <h1>SkillHub Admin Dashboard</h1>

      <h2>Welcome, Admin 👋</h2>

      <button onClick={() => (window.location.href = "/admin/users")}>
        Manage Users
      </button>
      <button onClick={() => (window.location.href = "/admin/requests")}>
  Manage Requests
</button>

      

      <button onClick={() => (window.location.href = "/admin/statistics")}>
  Statistics
</button>
<button
  onClick={() => {
    localStorage.removeItem("adminToken");
    window.location.href = "/admin/login";
  }}
>
  Logout
</button>
    </div>
  );
}

export default AdminDashboard;