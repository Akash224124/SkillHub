import { useEffect, useState } from "react";
import axios from "axios";

function Statistics() {
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalRequests: 0,
  });

  useEffect(() => {
    const fetchStatistics = async () => {
      try {
        const response = await axios.get(
          "http://10.116.157.62:5000/api/admin/statistics"
        );

        setStats(response.data);
      } catch (error) {
        console.error("Failed to load statistics:", error);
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

        <div className="admin-card-grid">

          <div className="admin-card">
            <h3>👥 Total Users</h3>
            <p className="admin-card-number">
              {stats.totalUsers}
            </p>
          </div>

          <div className="admin-card">
            <h3>📩 Total Requests</h3>
            <p className="admin-card-number">
              {stats.totalRequests}
            </p>
          </div>

        </div>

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