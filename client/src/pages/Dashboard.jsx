import { useEffect, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";

function Dashboard() {
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const [summary, setSummary] = useState(null);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadDashboard = async () => {
      const token = localStorage.getItem("token");
      const headers = { Authorization: `Bearer ${token}` };

      try {
        const [profileResponse, receivedResponse, sentResponse, connectionsResponse] =
          await Promise.all([
            axios.get("http://localhost:5000/api/users/me", { headers }),
            axios.get("http://localhost:5000/api/requests/received", { headers }),
            axios.get("http://localhost:5000/api/requests/sent", { headers }),
            axios.get("http://localhost:5000/api/requests/connections", { headers }),
          ]);

        const profile = profileResponse.data.user || profileResponse.data;
        const received = receivedResponse.data;
        const sent = sentResponse.data;
        const connections = connectionsResponse.data.filter(
          (connection, index, allConnections) => {
            const connectionId = String(connection.user?._id || connection.user);
            return allConnections.findIndex(
              (item) => String(item.user?._id || item.user) === connectionId,
            ) === index;
          },
        );

        setSummary({
          teaching: profile.skillsToTeach?.length || 0,
          learning: profile.skillsToLearn?.length || 0,
          requests: received.length + sent.length,
          connections: connections.length,
        });

        setActivity(
          [...received, ...sent]
            .sort(
              (first, second) =>
                new Date(second.updatedAt || second.createdAt) -
                new Date(first.updatedAt || first.createdAt),
            )
            .slice(0, 4),
        );
      } catch (loadError) {
        console.error("Dashboard data load failed:", loadError);
        setError(
          loadError.response?.data?.message ||
            "We couldn't load your latest SkillHub activity.",
        );
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, []);

  const summaryCards = [
    { label: "Skills teaching", key: "teaching", icon: "↗", link: "/skills" },
    { label: "Skills learning", key: "learning", icon: "◇", link: "/skills" },
    { label: "Skill requests", key: "requests", icon: "⇄", link: "/requests" },
    { label: "Connections", key: "connections", icon: "○", link: "/chat" },
  ];

  return (
    <main className="dashboard dashboard-page">
      <header className="dashboard-header">
        <div className="dashboard-welcome">
          <p className="dashboard-eyebrow">YOUR SKILL JOURNEY</p>
          <h1>Welcome back, {user.name || "there"}</h1>
          <p>Learn something new, share what you know, and grow together.</p>
        </div>
        <Link to="/notifications" className="notification-button">
          Notifications <span aria-hidden="true">↗</span>
        </Link>
      </header>

      {error && <div className="dashboard-load-error" role="alert">{error}</div>}

      <section className="dashboard-summary" aria-label="Your SkillHub summary">
        {summaryCards.map((card) => (
          <Link to={card.link} className="dashboard-summary-card" key={card.key}>
            <span className="summary-card-icon" aria-hidden="true">{card.icon}</span>
            <span className="summary-card-label">{card.label}</span>
            <strong>{loading ? "—" : summary?.[card.key] ?? 0}</strong>
            <span className="summary-card-link">View details <span aria-hidden="true">→</span></span>
          </Link>
        ))}
      </section>

      <section className="dashboard-content-grid">
        <div className="dashboard-activity-panel">
          <div className="dashboard-section-heading">
            <div>
              <p className="dashboard-eyebrow">STAY IN THE LOOP</p>
              <h2>Recent requests</h2>
            </div>
            <Link to="/requests">All requests <span aria-hidden="true">→</span></Link>
          </div>

          {loading ? (
            <div className="dashboard-empty-state">Loading your activity…</div>
          ) : activity.length === 0 ? (
            <div className="dashboard-empty-state">
              <span className="dashboard-empty-icon" aria-hidden="true">⇄</span>
              <h3>Your journey starts here</h3>
              <p>Find a skill you want to learn and send your first request.</p>
              <Link to="/skills" className="dashboard-inline-link">Explore skills →</Link>
            </div>
          ) : (
            <div className="dashboard-activity-list">
              {activity.map((request) => {
                const isReceived = String(request.receiver?._id) === String(user._id || user.id);
                const person = isReceived ? request.sender : request.receiver;

                return (
                  <div className="dashboard-activity-item" key={request._id}>
                    <span className="activity-avatar">
                      {person?.name?.charAt(0)?.toUpperCase() || "U"}
                    </span>
                    <div className="activity-description">
                      <strong>{person?.name || "SkillHub member"}</strong>
                      <span>{isReceived ? "sent you a request for" : "received your request for"} {request.skill}</span>
                    </div>
                    <span className={`status ${request.status}`}>{request.status}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <aside className="dashboard-quick-panel">
          <p className="dashboard-eyebrow">QUICK ACTIONS</p>
          <h2>Make your next move</h2>
          <Link to="/edit-profile" className="dashboard-quick-action">
            <span className="quick-action-icon" aria-hidden="true">＋</span>
            <span><strong>Update my skills</strong><small>Show what you teach and want to learn</small></span>
            <span aria-hidden="true">→</span>
          </Link>
          <Link to="/skills" className="dashboard-quick-action">
            <span className="quick-action-icon" aria-hidden="true">⌕</span>
            <span><strong>Browse skills</strong><small>Find a skill you want to learn</small></span>
            <span aria-hidden="true">→</span>
          </Link>
          <Link to="/edit-profile" className="dashboard-quick-action">
            <span className="quick-action-icon" aria-hidden="true">↗</span>
            <span><strong>Complete my profile</strong><small>Add a bio and introduce yourself</small></span>
            <span aria-hidden="true">→</span>
          </Link>
        </aside>
      </section>
    </main>
  );
}

export default Dashboard;
