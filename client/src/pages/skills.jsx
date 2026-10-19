import { useEffect, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";

function Skills() {
  const [search, setSearch] = useState("");

  const [teachSkill, setTeachSkill] = useState("");
  const [learnSkill, setLearnSkill] = useState("");

  const [skillsToTeach, setSkillsToTeach] = useState([]);
  const [skillsToLearn, setSkillsToLearn] = useState([]);

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const popularSkills = [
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

  const user = JSON.parse(localStorage.getItem("user") || "{}");

  // Load saved skills from the backend
useEffect(() => {
  const loadSkills = async () => {
    try {
      const token = localStorage.getItem("token");

      const response = await axios.get(
        "http://10.116.157.62:5000/api/users/me",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const savedUser = response.data.user || response.data;

      setSkillsToTeach(savedUser.skillsToTeach || []);
      setSkillsToLearn(savedUser.skillsToLearn || []);

      localStorage.setItem("user", JSON.stringify(savedUser));
    } catch (error) {
      console.error("Load skills error:", error);
    }
  };

  loadSkills();
}, []);
  

  const addTeachSkill = () => {
    const skill = teachSkill.trim();

    if (!skill) return;

    if (!skillsToTeach.includes(skill)) {
      setSkillsToTeach([...skillsToTeach, skill]);
    }

    setTeachSkill("");
    setMessage("");
  };

  const addLearnSkill = () => {
    const skill = learnSkill.trim();

    if (!skill) return;

    if (!skillsToLearn.includes(skill)) {
      setSkillsToLearn([...skillsToLearn, skill]);
    }

    setLearnSkill("");
    setMessage("");
  };

  const removeTeachSkill = (skill) => {
    setSkillsToTeach(
      skillsToTeach.filter((item) => item !== skill)
    );
  };

  const removeLearnSkill = (skill) => {
    setSkillsToLearn(
      skillsToLearn.filter((item) => item !== skill)
    );
  };

  const saveSkills = async () => {
    try {
      setSaving(true);
      setMessage("");

      const token = localStorage.getItem("token");

      const response = await axios.put(
        "http://10.116.157.62:5000/api/users/skills",
        {
          skillsToTeach,
          skillsToLearn,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      localStorage.setItem(
        "user",
        JSON.stringify(response.data.user)
      );

      setMessage("Skills saved successfully! ✅");
    } catch (error) {
      console.error("Save skills error:", error);

      setMessage(
        error.response?.data?.message ||
          "Failed to save skills."
      );
    } finally {
      setSaving(false);
    }
  };

  const filteredSkills = popularSkills.filter((skill) =>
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

          <h1>My Skills</h1>

          <p>
            Add the skills you can teach and the skills
            you want to learn.
          </p>
        </div>

        <Link
          to="/requests"
          className="skills-action"
        >
          View My Requests →
        </Link>
      </div>

      {/* MY SKILLS */}
      <div className="skills-manage-section">

        {/* TEACH */}
        <div className="skills-manage-card">
          <h2>🎓 Skills I Can Teach</h2>

          <p>
            Add skills that you are confident teaching.
          </p>

          <div className="skill-add-row">
            <input
              type="text"
              placeholder="Example: JavaScript"
              value={teachSkill}
              onChange={(e) =>
                setTeachSkill(e.target.value)
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addTeachSkill();
                }
              }}
            />

            <button
              type="button"
              onClick={addTeachSkill}
            >
              + Add
            </button>
          </div>

          <div className="my-skills-list">
            {skillsToTeach.length === 0 ? (
              <span className="skills-empty-text">
                No teaching skills added yet.
              </span>
            ) : (
              skillsToTeach.map((skill) => (
                <div
                  className="my-skill-tag"
                  key={skill}
                >
                  <span>{skill}</span>

                  <button
                    type="button"
                    onClick={() =>
                      removeTeachSkill(skill)
                    }
                  >
                    ×
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* LEARN */}
        <div className="skills-manage-card">
          <h2>📚 Skills I Want to Learn</h2>

          <p>
            Add skills that you want to learn.
          </p>

          <div className="skill-add-row">
            <input
              type="text"
              placeholder="Example: Python"
              value={learnSkill}
              onChange={(e) =>
                setLearnSkill(e.target.value)
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addLearnSkill();
                }
              }}
            />

            <button
              type="button"
              onClick={addLearnSkill}
            >
              + Add
            </button>
          </div>

          <div className="my-skills-list">
            {skillsToLearn.length === 0 ? (
              <span className="skills-empty-text">
                No learning skills added yet.
              </span>
            ) : (
              skillsToLearn.map((skill) => (
                <div
                  className="my-skill-tag"
                  key={skill}
                >
                  <span>{skill}</span>

                  <button
                    type="button"
                    onClick={() =>
                      removeLearnSkill(skill)
                    }
                  >
                    ×
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* SAVE */}
      <div className="skills-save-section">
        <button
          type="button"
          className="skills-save-button"
          onClick={saveSkills}
          disabled={saving}
        >
          {saving ? "Saving..." : "💾 Save My Skills"}
        </button>

        {message && (
          <p className="skills-save-message">
            {message}
          </p>
        )}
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

      {/* POPULAR SKILLS */}
      <div className="skills-grid">

        {filteredSkills.map((skill) => (
          <div
            className="skill-card"
            key={skill.name}
          >
            <div className="skill-card-icon">
              {skill.icon}
            </div>

            <span>
              {skill.category}
            </span>

            <h3>
              {skill.name}
            </h3>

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