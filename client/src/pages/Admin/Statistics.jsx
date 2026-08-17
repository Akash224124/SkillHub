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
          "http://localhost:5000/api/admin/statistics"
        );

        setStats(response.data);
      } catch (error) {
        console.error("Failed to load statistics:", error);
      }
    };

    fetchStatistics();
  }, []);

  return (
    <div>
      <h1>SkillHub Statistics</h1>

      <div>
        <h2>Total Users</h2>
        <p>{stats.totalUsers}</p>
      </div>

      <div>
        <h2>Total Requests</h2>
        <p>{stats.totalRequests}</p>
      </div>
    </div>
  );
}

export default Statistics;