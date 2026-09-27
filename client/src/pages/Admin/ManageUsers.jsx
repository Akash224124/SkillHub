import { useEffect, useState } from "react";
import axios from "axios";

function ManageUsers() {
  const [users, setUsers] = useState([]);

  const fetchUsers = async () => {
    try {
      const response = await axios.get(
        "http://localhost:5000/api/admin/users"
      );

      setUsers(response.data);
    } catch (error) {
      console.error("Failed to load users:", error);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this user?"
    );

    if (!confirmed) return;

    try {
      await axios.delete(
        `http://localhost:5000/api/admin/users/${id}`
      );

      setUsers((previousUsers) =>
        previousUsers.filter((user) => user._id !== id)
      );
    } catch (error) {
      console.error("Failed to delete user:", error);
      alert("Failed to delete user");
    }
  };

  return (
    <div className="admin-page">
      <div className="admin-container">

        <div className="admin-title">
          <h1>Manage Users</h1>
          <p>View and manage SkillHub users.</p>
        </div>

        {users.length === 0 ? (
          <div className="admin-card">
            <h3>No Users Found</h3>
            <p>There are currently no registered users.</p>
          </div>
        ) : (
          <div className="admin-users-grid">
            {users.map((user) => (
              <div className="admin-user-card" key={user._id}>
                <div className="admin-user-avatar">
                  {user.name
                    ? user.name.charAt(0).toUpperCase()
                    : "U"}
                </div>

                <div className="admin-user-info">
                  <h3>{user.name || "Unknown User"}</h3>
                  <p>{user.email}</p>

                  {user.bio && <span>{user.bio}</span>}
                </div>

                <button
                  className="admin-delete-button"
                  onClick={() => handleDelete(user._id)}
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}

        <button
          className="admin-button admin-back-button"
          onClick={() => {
            window.location.href = "/admin/dashboard";
          }}
        >
          ← Back to Dashboard
        </button>

      </div>
    </div>
  );
}

export default ManageUsers;