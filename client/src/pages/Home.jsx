import { Link } from "react-router-dom";

function Home() {
  return (
    <div className="skillhub-home-new">

      {/* ================= HERO ================= */}
      <section className="home-hero">

        {/* LEFT SIDE */}
        <div className="home-hero-left">

          <div className="home-badge">
            <span></span>
            WELCOME TO SKILLHUB
          </div>

          <h1>
            Learn.
            <br />
            <span>Share.</span> Grow.
          </h1>

          <p>
            Connect with people, discover new skills,
            <br />
            and exchange knowledge with a community
            <br />
            that learns together.
          </p>

          <div className="home-buttons">

            <Link to="/skills" className="home-primary-btn">
              Explore Skills →
            </Link>

            <Link to="/register" className="home-secondary-btn">
              Create Account
            </Link>

          </div>

        </div>


        {/* RIGHT SIDE */}
        <div className="home-hero-right">

          <div className="skill-network">

            {/* CENTER */}
            <div className="network-center">

              <div className="network-logo">
                ◆
              </div>

              <div className="network-title">
                Skill<span>Hub</span>
              </div>

            </div>


            {/* TOP LEFT */}
            <div className="network-person person-one">

              <div className="person-avatar">
                👨🏻
              </div>

              <div className="person-info">
                <small>Can teach</small>
                <strong>⚛ React</strong>
              </div>

              <span className="person-arrow">↗</span>

            </div>


            {/* TOP RIGHT */}
            <div className="network-person person-two">

              <div className="person-avatar">
                👩🏻
              </div>

              <div className="person-info">
                <small>Wants to learn</small>
                <strong>▣ UI / UX Design</strong>
              </div>

              <span className="person-arrow">✦</span>

            </div>


            {/* BOTTOM LEFT */}
            <div className="network-person person-three">

              <div className="person-avatar">
                👩🏻‍💻
              </div>

              <div className="person-info">
                <small>Can teach</small>
                <strong>🐍 Python</strong>
              </div>

              <span className="person-arrow">↗</span>

            </div>


            {/* BOTTOM RIGHT */}
            <div className="network-person person-four">

              <div className="person-avatar">
                👨🏻‍💻
              </div>

              <div className="person-info">
                <small>Wants to learn</small>
                <strong>📷 Photography</strong>
              </div>

              <span className="person-arrow">✦</span>

            </div>


            {/* CONNECTION DOTS */}
            <div className="network-dot dot-one"></div>
            <div className="network-dot dot-two"></div>
            <div className="network-dot dot-three"></div>
            <div className="network-dot dot-four"></div>

          </div>


          {/* RIGHT TEXT */}
          <div className="network-message">
            <span>Real People</span>
            <span>Real Skills</span>
            <span>Real Growth</span>
            <i></i>
          </div>


          {/* FLOATING CARD */}
          <div className="home-floating-card">

            <div className="floating-icon">
              💡
            </div>

            <div>
              <strong>New skills.</strong>
              <small>Bigger opportunities.</small>
            </div>

          </div>

        </div>

      </section>


      {/* ================= ABOUT ================= */}
      <section className="home-intro">

        <div className="home-section-label">
          01 — ABOUT SKILLHUB
        </div>


        <div className="home-intro-layout">

          {/* LEFT */}
          <div className="home-intro-content">

            <h2>
              Skills are
              <br />
              <span>meant to be shared.</span>
            </h2>

            

          </div>


          {/* RIGHT FEATURE CARDS */}
          <div className="home-feature-grid">

            {/* CARD 1 */}
            <div className="home-feature-card">

              <div className="feature-icon">
                +
              </div>

              <h3>
                Teach a skill
              </h3>

              <p>
                Share the skills you know and
                help another person learn.
              </p>

              <Link to="/skills">
                Start Teaching →
              </Link>

            </div>


            {/* CARD 2 */}
            <div className="home-feature-card featured">

              <div className="feature-icon">
                ↔
              </div>

              <h3>
                Exchange knowledge
              </h3>

              <p>
                Learning does not have to be
                one-directional. Teach something,
                learn something and grow together.
              </p>

              <Link to="/skills">
                Join the Community →
              </Link>

            </div>


            {/* CARD 3 */}
            <div className="home-feature-card">

              <div className="feature-icon">
                👥
              </div>

              <h3>
                Build connections
              </h3>

              <p>
                Meet people with different skills,
                interests and experiences.
              </p>

              <Link to="/skills">
                Explore People →
              </Link>

            </div>

          </div>

        </div>

      </section>


      {/* ================= HOW IT WORKS ================= */}
      <section className="home-process">

        <div className="home-section-label">
          02 — HOW IT WORKS
        </div>

        <div className="home-process-grid">

          <div className="home-process-card">

            <span className="process-number">
              01
            </span>

            <div className="process-icon">
              ⌕
            </div>

            <h3>
              Choose a Skill
            </h3>

            <p>
              Find something you want to learn
              from the available skills.
            </p>

          </div>


          <div className="home-process-card">

            <span className="process-number">
              02
            </span>

            <div className="process-icon">
              ◎
            </div>

            <h3>
              Find a Teacher
            </h3>

            <p>
              Discover people who have experience
              with the skill you want.
            </p>

          </div>


          <div className="home-process-card">

            <span className="process-number">
              03
            </span>

            <div className="process-icon">
              ↔
            </div>

            <h3>
              Start Learning
            </h3>

            <p>
              Send a request, connect through chat,
              and exchange knowledge.
            </p>

          </div>

        </div>

      </section>


      {/* ================= CTA ================= */}
      <section className="home-final">

        <div className="home-final-small">
          03 — GET STARTED
        </div>

        <h2>
          What will you
          <br />
          <span>learn today?</span>
        </h2>

        <p>
          Join SkillHub and start exchanging
          knowledge with people around you.
        </p>

        <Link
          to="/register"
          className="home-final-btn"
        >
          Join SkillHub →
        </Link>

      </section>


      {/* ================= FOOTER ================= */}
      <footer className="home-footer">

        <div className="footer-logo">
          Skill<span>Hub</span>
        </div>

        <div className="footer-text">
          Learn. Share. Grow.
        </div>

        <div className="footer-links">

          <Link to="/">
            Home
          </Link>

          <Link to="/skills">
            Skills
          </Link>

          <Link to="/login">
            Login
          </Link>

        </div>

      </footer>

    </div>
  );
}

export default Home;