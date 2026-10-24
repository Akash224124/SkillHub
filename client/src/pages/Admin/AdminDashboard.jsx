import { useEffect, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";

const API_URL = "http://localhost:5000";

function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const loadStats = async () => {
      try {
        const response = await axios.get(`${API_URL}/api/admin/statistics`, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("adminToken")}`,
          },
          signal: controller.signal,
        });
        setStats(response.data);
      } catch (requestError) {
        if (requestError.code === "ERR_CANCELED") return;
        console.error("Failed to load admin statistics:", requestError);
        setError(
          requestError.response?.data?.message ||
            "Could not load platform statistics.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    loadStats();
    return () => controller.abort();
  }, []);

  const logout = () => {
    localStorage.removeItem("adminToken");
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.href = "/admin/login";
  };

  const cards = stats
    ? [
        ["Registered users", stats.totalUsers],
        ["Administrators", stats.totalAdmins],
        ["Skills offered", stats.totalSkillsOffered],
        ["Skills wanted", stats.totalSkillsWanted],
        ["Pending requests", stats.pendingRequests],
        ["Bookings and sessions", stats.totalBookings],
      ]
    : [];

  return (
    <main className="admin-page admin-dashboard-page">
      <div className="admin-container">
        <header className="admin-title">
          <div>
            <p className="admin-eyebrow">SKILLHUB OPERATIONS</p>
            <h1>Admin dashboard</h1>
            <p>Platform activity and account management.</p>
          </div>
          <button type="button" className="admin-outline-button" onClick={logout}>
            Sign out
          </button>
        </header>

        <nav className="admin-dashboard-nav" aria-label="Admin tools">
          <Link to="/admin/users">Manage users</Link>
          <Link to="/admin/requests">Manage skill requests</Link>
          <Link to="/admin/statistics">Detailed statistics</Link>
        </nav>

        {loading ? (
          <div className="admin-dashboard-state" role="status">
            Loading platform statistics…
          </div>
        ) : error ? (
          <div className="admin-dashboard-state admin-dashboard-error" role="alert">
            <p>{error}</p>
            <button
              type="button"
              className="admin-outline-button"
              onClick={() => window.location.reload()}
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            <section className="admin-metrics-grid" aria-label="Platform totals">
              {cards.map(([label, value]) => (
                <article className="admin-metric-card" key={label}>
                  <span>{label}</span>
                  <strong>{Number(value).toLocaleString()}</strong>
                </article>
              ))}
            </section>

            <section className="admin-activity-panel" aria-labelledby="admin-activity-title">
              <div className="admin-activity-heading">
                <div>
                  <p className="admin-eyebrow">LATEST UPDATES</p>
                  <h2 id="admin-activity-title">Recent platform activity</h2>
                </div>
                <span>
                  {stats.totalRequests.toLocaleString()} skill requests
                </span>
              </div>
              {stats.recentActivity.length ? (
                <ol className="admin-activity-list">
                  {stats.recentActivity.map((activity, index) => (
                    <li key={`${activity.type}-${activity.createdAt}-${index}`}>
                      <span className="admin-activity-dot" aria-hidden="true" />
                      <div>
                        <p>{activity.description}</p>
                        <time dateTime={activity.createdAt}>
                          {new Date(activity.createdAt).toLocaleString()}
                        </time>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="admin-dashboard-empty">
                  Activity will appear here as members join and use SkillHub.
                </p>
              )}
            </section>
            <p className="admin-data-note">
              Account active/inactive status is not tracked in the current user model.
            </p>
          </>
        )}
      </div>
    </main>
  );
}

export default AdminDashboard;
