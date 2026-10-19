
import { useState } from "react";
import axios from "axios";

function SearchSkills() {
  const [skill, setSkill] = useState("");
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const searchTeachers = async (e) => {
    e.preventDefault();

    if (!skill.trim()) {
      setMessage("Please enter a skill to search.");
      setTeachers([]);
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      const response = await axios.get(
        `http://10.116.157.62:5000/api/users/teachers?skill=${encodeURIComponent(
          skill.trim()
        )}`
      );

      setTeachers(response.data);

      if (response.data.length === 0) {
        setMessage("No teachers found for this skill.");
      }
    } catch (error) {
      console.error("Search skills error:", error);
      setTeachers([]);
      setMessage("Could not load teachers. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-heading">
        <div>
          <p className="eyebrow">SKILL EXCHANGE</p>
          <h1>Search Skills</h1>
          <p>Find people who can teach you something new.</p>
        </div>
      </div>

      <form onSubmit={searchTeachers}>
        <input
          type="text"
          value={skill}
          onChange={(e) => setSkill(e.target.value)}
          placeholder="Enter a skill, e.g. JavaScript"
          aria-label="Skill to search"
        />
        <button type="submit" disabled={loading}>
          {loading ? "Searching..." : "Search Teachers"}
        </button>
      </form>

      {message && <p role="status">{message}</p>}

      <div className="request-grid">
        {teachers.map((teacher) => (
          <div className="request-card" key={teacher._id}>
            <h3>{teacher.name}</h3>
            <p>{teacher.bio || "SkillHub member"}</p>
            <p>
              Teaches: {(teacher.skillsToTeach || []).join(", ")}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default SearchSkills;
