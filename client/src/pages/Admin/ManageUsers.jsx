import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";

const API_URL = "http://localhost:5000";
const PAGE_SIZE = 20;

function ManageUsers() {
  const [users, setUsers] = useState([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("all");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busyUserId, setBusyUserId] = useState("");
  const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
  const currentUserId = String(currentUser.id || currentUser._id || "");

  const fetchUsers = useCallback(async (signal) => {
    try {
      const response = await axios.get(`${API_URL}/api/admin/users`, {
        params: { search, role, page, limit: PAGE_SIZE },
        headers: {
          Authorization: `Bearer ${localStorage.getItem("adminToken")}`,
        },
        signal,
      });
      setUsers(response.data.users);
      setPages(response.data.pagination.pages);
    } catch (requestError) {
      if (requestError.code === "ERR_CANCELED") return;
      console.error("Failed to load admin users:", requestError);
      setError(
        requestError.response?.data?.message ||
          "Could not load users. Please try again.",
      );
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [page, role, search]);

  useEffect(() => {
    const controller = new AbortController();
    const loadUsers = async () => {
      await Promise.resolve();
      if (!controller.signal.aborted) fetchUsers(controller.signal);
    };
    loadUsers();
    return () => controller.abort();
  }, [fetchUsers]);

  const applySearch = (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setPage(1);
    setSearch(searchInput.trim());
  };

  const changeRole = async (user, nextRole) => {
    const action = nextRole === "admin" ? "promote" : "demote";
    if (!window.confirm(`${action[0].toUpperCase()}${action.slice(1)} ${user.name} ${nextRole === "admin" ? "to administrator" : "to a standard account"}?`)) {
      return;
    }

    setBusyUserId(user._id);
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const response = await axios.patch(
        `${API_URL}/api/admin/users/${user._id}/role`,
        { role: nextRole },
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("adminToken")}`,
          },
        },
      );
      setSuccess(`${response.data.user.name} is now ${nextRole === "admin" ? "an administrator" : "a standard user"}.`);
      await fetchUsers();
    } catch (requestError) {
      console.error("Failed to update user role:", requestError);
      setError(
        requestError.response?.data?.message || "Could not update this account role.",
      );
    } finally {
      setBusyUserId("");
    }
  };

  const deleteUser = async (user) => {
    if (!window.confirm(`Permanently delete ${user.name}'s account? This action cannot be undone.`)) {
      return;
    }

    setBusyUserId(user._id);
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      await axios.delete(`${API_URL}/api/admin/users/${user._id}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("adminToken")}`,
        },
      });
      setSuccess(`${user.name}'s account was deleted.`);
      if (users.length === 1 && page > 1) setPage((currentPage) => currentPage - 1);
      else await fetchUsers();
    } catch (requestError) {
      console.error("Failed to delete user:", requestError);
      setError(
        requestError.response?.data?.message || "Could not delete this account.",
      );
    } finally {
      setBusyUserId("");
    }
  };

  return (
    <main className="admin-page admin-dashboard-page">
      <div className="admin-container">
        <Link className="admin-subpage-back" to="/admin/dashboard" aria-label="Back to admin dashboard">
          <span aria-hidden="true">←</span>
          <span>Back to admin dashboard</span>
        </Link>
        <header className="admin-title">
          <div>
            <p className="admin-eyebrow">ACCOUNT DIRECTORY</p>
            <h1>Manage users</h1>
            <p>Search member profiles, skills, and administrator roles.</p>
          </div>
        </header>

        <form className="admin-user-filters" onSubmit={applySearch}>
          <label>
            Search users
            <input
              type="search"
              value={searchInput}
              maxLength={100}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Name or email"
            />
          </label>
          <label>
            Role
            <select
              value={role}
              onChange={(event) => {
                setLoading(true);
                setError("");
                setPage(1);
                setRole(event.target.value);
              }}
            >
              <option value="all">All roles</option>
              <option value="user">Standard users</option>
              <option value="admin">Administrators</option>
            </select>
          </label>
          <button type="submit" className="admin-button">Search</button>
        </form>

        {success && <p className="admin-feedback-success" role="status">{success}</p>}
        {error && <p className="admin-feedback-error" role="alert">{error}</p>}

        {loading ? (
          <div className="admin-dashboard-state" role="status">Loading users…</div>
        ) : error && users.length === 0 ? (
          <div className="admin-dashboard-state">
            <button
              type="button"
              className="admin-outline-button"
              onClick={() => {
                setLoading(true);
                setError("");
                fetchUsers();
              }}
            >
              Try again
            </button>
          </div>
        ) : users.length === 0 ? (
          <div className="admin-dashboard-state">
            <h2>No users found</h2>
            <p>Try a different name, email, or role filter.</p>
          </div>
        ) : (
          <div className="admin-users-grid">
            {users.map((user) => {
              const isSelf = String(user._id) === currentUserId;
              return (
                <article className="admin-user-card" key={user._id}>
                  <div className="admin-user-avatar">
                    {user.profileImage ? (
                      <img
                        src={user.profileImage.startsWith("http")
                          ? user.profileImage
                          : `${API_URL}${user.profileImage}`}
                        alt=""
                      />
                    ) : (
                      (user.name || "U").charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="admin-user-info">
                    <div className="admin-user-name-row">
                      <h2>{user.name || "Unknown user"}</h2>
                      <span className={`admin-role-badge admin-role-${user.role}`}>
                        {user.role}
                      </span>
                    </div>
                    <p>{user.email}</p>
                    {user.bio && <p>{user.bio}</p>}
                    <p className="admin-user-skills">
                      <strong>Teaches:</strong> {user.skillsToTeach?.join(", ") || "None listed"}
                    </p>
                    <p className="admin-user-skills">
                      <strong>Wants to learn:</strong> {user.skillsToLearn?.join(", ") || "None listed"}
                    </p>
                    <time dateTime={user.createdAt}>
                      Joined {new Date(user.createdAt).toLocaleDateString()}
                    </time>
                  </div>
                  <div className="admin-user-actions">
                    {user.role === "admin" ? (
                      <button
                        type="button"
                        className="admin-outline-button"
                        onClick={() => changeRole(user, "user")}
                        disabled={isSelf || busyUserId === user._id}
                        title={isSelf ? "You cannot demote your own account." : undefined}
                      >
                        Demote
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="admin-button"
                        onClick={() => changeRole(user, "admin")}
                        disabled={busyUserId === user._id}
                      >
                        Promote
                      </button>
                    )}
                    <button
                      type="button"
                      className="admin-delete-button"
                      onClick={() => deleteUser(user)}
                      disabled={isSelf || busyUserId === user._id}
                      title={isSelf ? "You cannot delete your own account." : undefined}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {!loading && pages > 1 && (
          <nav className="admin-pagination" aria-label="User pages">
            <button
              type="button"
              className="admin-outline-button"
              onClick={() => setPage((currentPage) => Math.max(1, currentPage - 1))}
              disabled={page <= 1}
            >
              Previous
            </button>
            <span>Page {page} of {pages}</span>
            <button
              type="button"
              className="admin-outline-button"
              onClick={() => setPage((currentPage) => Math.min(pages, currentPage + 1))}
              disabled={page >= pages}
            >
              Next
            </button>
          </nav>
        )}
      </div>
    </main>
  );
}

export default ManageUsers;
