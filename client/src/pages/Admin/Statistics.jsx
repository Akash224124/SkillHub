import { useEffect, useState } from "react";
import axios from "axios";

function Statistics() {
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalRequests: 0,
    pendingRequests: 0,
    totalSkillsOffered: 0,
    totalSkillsWanted: 0,
    totalBookings: 0,
    totalAdmins: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchStatistics = async () => {
      try {
        const response = await axios.get(
          "http://localhost:5000/api/admin/statistics",
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("adminToken")}`,
            },
          },
        );

        setStats(response.data);
      } catch (error) {
        console.error("Failed to load statistics:", error);
        setError(
          error.response?.data?.message || "Could not load platform statistics.",
        );
      } finally {
        setLoading(false);
      }
    };

    fetchStatistics();
  }, []);

  return (
    <div className="admin-page">
      <div className="admin-container">

        <div className="admin-title">
          <h1>SkillHub Statistics</h1>
          <p>Overview of activity on the SkillHub platform.</p>
        </div>

        {loading ? (
          <p role="status">Loading statistics…</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : (
          <div className="admin-card-grid">
            {[
              ["Registered users", stats.totalUsers],
              ["Administrators", stats.totalAdmins],
              ["Skills offered", stats.totalSkillsOffered],
              ["Skills wanted", stats.totalSkillsWanted],
              ["Pending requests", stats.pendingRequests],
              ["All skill requests", stats.totalRequests],
              ["Bookings and sessions", stats.totalBookings],
            ].map(([label, value]) => (
              <div className="admin-card" key={label}>
                <h3>{label}</h3>
                <p className="admin-card-number">{Number(value).toLocaleString()}</p>
              </div>
            ))}
            <p className="admin-data-note">
              Active/inactive account counts are not available because account status
              is not tracked in the current model.
            </p>
          </div>
        )}

        <button
          className="admin-button"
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

export default Statistics;