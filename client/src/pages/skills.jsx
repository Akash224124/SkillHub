import { useState } from "react";
import { Link } from "react-router-dom";

function Skills() {
  const [search, setSearch] = useState("");

  const popularSkills = [
    { name: "JavaScript", category: "Programming", icon: "💻" },
    { name: "React", category: "Programming", icon: "⚛️" },
    { name: "Python", category: "Programming", icon: "🐍" },
    { name: "UI/UX Design", category: "Design", icon: "🎨" },
    { name: "Photography", category: "Creative", icon: "📷" },
    { name: "English", category: "Language", icon: "🌐" },
  ];

  const filteredSkills = popularSkills.filter((skill) =>
    `${skill.name} ${skill.category}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  return (
    <main className="skills-page">
      <header className="skills-hero">
        <div>
          <p className="dashboard-eyebrow">SKILL EXCHANGE</p>
          <h1>Explore Skills</h1>
          <p>Discover a skill you would like to learn.</p>
        </div>

        <div className="skills-hero-actions">
          <Link to="/edit-profile" className="skills-action">
            Manage My Skills →
          </Link>
          <Link
            to="/requests"
            className="skills-action skills-action-secondary"
          >
            View My Requests →
          </Link>
        </div>
      </header>

      <section className="skills-toolbar" aria-label="Search skills">
        <div>
          <h2>Popular Skills</h2>
          <p>Find something new to learn.</p>
        </div>

        <input
          type="search"
          placeholder="Search skills..."
          className="skills-search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Search popular skills"
        />
      </section>

      <section className="skills-grid" aria-label="Popular skills">
        {filteredSkills.map((skill) => (
          <article className="skill-card" key={skill.name}>
            <div className="skill-card-icon" aria-hidden="true">
              {skill.icon}
            </div>
            <span>{skill.category}</span>
            <h3>{skill.name}</h3>
            <Link
              to={`/teachers?skill=${encodeURIComponent(skill.name)}`}
              className="skill-card-button"
            >
              Find Teachers →
            </Link>
          </article>
        ))}

        {filteredSkills.length === 0 && (
          <div className="skills-no-results">
            <div aria-hidden="true">🔍</div>
            <h3>No skills found</h3>
            <p>Try searching for another skill.</p>
          </div>
        )}
      </section>
    </main>
  );
}

export default Skills;
