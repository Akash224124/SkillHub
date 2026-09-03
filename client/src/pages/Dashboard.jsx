import { Link } from "react-router-dom";

function Dashboard() {
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  return (
    <div className="dashboard">

      {/* Hero */}
      <header className="dashboard-header">
        <div className="dashboard-welcome">
          <p className="dashboard-eyebrow">YOUR SKILL JOURNEY</p>

          <h1>
            Welcome back, {user.name || "User"} 👋
          </h1>

          <p>
            Learn new skills, share what you know, and connect
            with people through SkillHub.
          </p>
        </div>

        <Link
          to="/notifications"
          className="notification-button"
        >
          🔔 Notifications
        </Link>
      </header>

      {/* Main Features */}
      <section className="dashboard-grid">

        <Link to="/requests" className="dashboard-card">
          <div className="card-top">
            <div className="card-icon">🤝</div>
            <span className="card-arrow">→</span>
          </div>

          <h2>Skill Requests</h2>

          <p>
            Send, receive and manage your skill exchange
            requests.
          </p>

          <span className="card-link">
            View Requests →
          </span>
        </Link>

        <Link to="/chat" className="dashboard-card">
          <div className="card-top">
            <div className="card-icon">💬</div>
            <span className="card-arrow">→</span>
          </div>

          <h2>Messages</h2>

          <p>
            Connect with other learners and exchange
            knowledge through chat.
          </p>

          <span className="card-link">
            Open Chat →
          </span>
        </Link>

        <Link to="/notifications" className="dashboard-card">
          <div className="card-top">
            <div className="card-icon">🔔</div>
            <span className="card-arrow">→</span>
          </div>

          <h2>Notifications</h2>

          <p>
            Stay updated about your requests, messages and
            SkillHub activity.
          </p>

          <span className="card-link">
            View Notifications →
          </span>
        </Link>

        <Link to="/skills" className="dashboard-card">
          <div className="card-top">
            <div className="card-icon">🎯</div>
            <span className="card-arrow">→</span>
          </div>

          <h2>Learn & Teach</h2>

          <p>
            Discover skills you want to learn and share the
            skills you already know.
          </p>

          <span className="card-link">
            Explore Skills →
          </span>
        </Link>

      </section>

      {/* How it works */}
      <section className="dashboard-info">

        <div className="info-heading">
          <p className="dashboard-eyebrow">GET STARTED</p>

          <h2>How SkillHub Works</h2>

          <p>
            Exchange knowledge with a simple four-step process.
          </p>
        </div>

        <div className="steps">

          <div className="step">
            <strong>01</strong>

            <div>
              <h3>Find a Skill</h3>
              <p>
                Find someone who can teach the skill you want
                to learn.
              </p>
            </div>
          </div>

          <div className="step">
            <strong>02</strong>

            <div>
              <h3>Send a Request</h3>
              <p>
                Send a skill exchange request to another
                SkillHub user.
              </p>
            </div>
          </div>

          <div className="step">
            <strong>03</strong>

            <div>
              <h3>Connect</h3>
              <p>
                Accept the request and communicate through
                chat.
              </p>
            </div>
          </div>

          <div className="step">
            <strong>04</strong>

            <div>
              <h3>Complete</h3>
              <p>
                Complete the exchange and build your skills.
              </p>
            </div>
          </div>

        </div>
      </section>

    </div>
  );
}

export default Dashboard;