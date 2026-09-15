import { Link } from "react-router-dom";
import { useState } from "react";

function Skills() {
  const [search, setSearch] = useState("");

  const skills = [
    {
      name: "JavaScript",
      category: "Programming",
      icon: "💻",
    },
    {
      name: "React",
      category: "Programming",
      icon: "⚛️",
    },
    {
      name: "Python",
      category: "Programming",
      icon: "🐍",
    },
    {
      name: "UI/UX Design",
      category: "Design",
      icon: "🎨",
    },
    {
      name: "Photography",
      category: "Creative",
      icon: "📷",
    },
    {
      name: "English",
      category: "Language",
      icon: "🌐",
    },
  ];

  // Search skills
  const filteredSkills = skills.filter((skill) =>
    `${skill.name} ${skill.category}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="skills-page">

      {/* HERO */}
      <div className="skills-hero">
        <div>
          <p className="dashboard-eyebrow">
            SKILL EXCHANGE
          </p>

          <h1>Explore Skills</h1>

          <p>
            Discover skills you want to learn and connect
            with people who can teach them.
          </p>
        </div>

        <Link
          to="/requests"
          className="skills-action"
        >
          View My Requests →
        </Link>
      </div>

      {/* SEARCH */}
      <div className="skills-toolbar">
        <div>
          <h2>Popular Skills</h2>

          <p>
            Find something new to learn.
          </p>
        </div>

        <input
          type="text"
          placeholder="Search skills..."
          className="skills-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* SKILLS */}
      <div className="skills-grid">

        {filteredSkills.map((skill) => (
          <div
            className="skill-card"
            key={skill.name}
          >

            {/* ICON */}
            <div className="skill-card-icon">
              {skill.icon}
            </div>

            {/* CATEGORY */}
            <span>
              {skill.category}
            </span>

            {/* SKILL NAME */}
            <h3>
              {skill.name}
            </h3>

            {/* FIND TEACHERS */}
            <Link
              to={`/teachers?skill=${encodeURIComponent(
                skill.name
              )}`}
              className="skill-card-button"
            >
              Find Teachers →
            </Link>

          </div>
        ))}

        {/* NO RESULTS */}
        {filteredSkills.length === 0 && (
          <div className="skills-no-results">

            <div>🔍</div>

            <h3>
              No skills found
            </h3>

            <p>
              Try searching for another skill.
            </p>

          </div>
        )}

      </div>

    </div>
  );
}

export default Skills;