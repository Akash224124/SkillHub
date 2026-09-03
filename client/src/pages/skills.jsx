import { Link } from "react-router-dom";
import { useState } from "react";
import axios from "axios";

function Skills() {
  const [search, setSearch] = useState("");
  const [teachers, setTeachers] = useState([]);
  const [selectedSkill, setSelectedSkill] = useState("");
  const [loadingTeachers, setLoadingTeachers] = useState(false);
  const [requestingTeacher, setRequestingTeacher] = useState("");
  const [sentRequests, setSentRequests] = useState([]);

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

  // Find teachers
  const findTeachers = async (skill) => {
    console.log("Find Teachers clicked:", skill);

    setSelectedSkill(skill);
    setLoadingTeachers(true);
    setTeachers([]);

    try {
      const response = await axios.get(
        `http://localhost:5000/api/users/teachers?skill=${encodeURIComponent(
          skill
        )}`
      );

      console.log("Teachers found:", response.data);

      setTeachers(response.data);
    } catch (error) {
      console.error("Find teachers error:", error);

      setTeachers([]);
    } finally {
      setLoadingTeachers(false);
    }
  };

  // Send skill request
  const sendSkillRequest = async (teacher) => {
    try {
      const token = localStorage.getItem("token");

      if (!token) {
        alert("Please login first.");
        return;
      }

      setRequestingTeacher(teacher._id);

      const response = await axios.post(
        "http://localhost:5000/api/requests",
        {
          receiver: teacher._id,
          skill: selectedSkill,
          message: `Hi ${teacher.name}, I would like to learn ${selectedSkill} from you.`,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      console.log("Request sent:", response.data);

      // Remember that request was sent
      setSentRequests((previous) => [
        ...previous,
        teacher._id,
      ]);

      alert(
        response.data.message ||
          "Skill request sent successfully!"
      );
    } catch (error) {
      console.error("Send request error:", error);

      alert(
        error.response?.data?.message ||
          "Failed to send skill request."
      );
    } finally {
      setRequestingTeacher("");
    }
  };

  // Close teachers
  const closeTeachers = () => {
    setSelectedSkill("");
    setTeachers([]);
  };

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
            <div className="skill-card-icon">
              {skill.icon}
            </div>

            <span>
              {skill.category}
            </span>

            <h3>
              {skill.name}
            </h3>

            <button
              className="skill-card-button"
              type="button"
              onClick={() =>
                findTeachers(skill.name)
              }
            >
              Find Teachers →
            </button>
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

      {/* TEACHERS */}
      {selectedSkill && (
        <section className="teachers-section">

          <div className="teachers-heading">
            <div>
              <p className="dashboard-eyebrow">
                TEACHERS
              </p>

              <h2>
                People who teach {selectedSkill}
              </h2>
            </div>

            <button
              className="close-teachers"
              type="button"
              onClick={closeTeachers}
            >
              Close
            </button>
          </div>

          {/* LOADING */}
          {loadingTeachers && (
            <div className="teachers-empty">
              <div>⏳</div>

              <h3>
                Finding teachers...
              </h3>

              <p>
                Searching SkillHub users.
              </p>
            </div>
          )}

          {/* NO TEACHERS */}
          {!loadingTeachers &&
            teachers.length === 0 && (
              <div className="teachers-empty">
                <div>👨‍🏫</div>

                <h3>
                  No teachers found
                </h3>

                <p>
                  No SkillHub users are currently
                  teaching {selectedSkill}.
                </p>
              </div>
            )}

          {/* TEACHERS FOUND */}
          {!loadingTeachers &&
            teachers.length > 0 && (
              <div className="teachers-grid">

                {teachers.map((teacher) => {
                  const requestSent =
                    sentRequests.includes(
                      teacher._id
                    );

                  const sending =
                    requestingTeacher ===
                    teacher._id;

                  return (
                    <div
                      className="teacher-card"
                      key={teacher._id}
                    >

                      {/* AVATAR */}
                      <div className="teacher-avatar">
                        {teacher.profileImage ? (
                          <img
                            src={teacher.profileImage}
                            alt={teacher.name}
                          />
                        ) : (
                          teacher.name
                            ?.charAt(0)
                            .toUpperCase()
                        )}
                      </div>

                      {/* NAME */}
                      <h3>
                        {teacher.name}
                      </h3>

                      {/* EMAIL */}
                      <p className="teacher-email">
                        {teacher.email}
                      </p>

                      {/* BIO */}
                      <p className="teacher-bio">
                        {teacher.bio ||
                          "Ready to share knowledge with the SkillHub community."}
                      </p>

                      {/* SKILLS */}
                      {teacher.skillsToTeach?.length > 0 && (
                        <div className="teacher-skills">
                          {teacher.skillsToTeach.map(
                            (skill) => (
                              <span key={skill}>
                                {skill}
                              </span>
                            )
                          )}
                        </div>
                      )}

                      {/* REQUEST */}
                      <button
                        className="teacher-request-button"
                        type="button"
                        onClick={() =>
                          sendSkillRequest(
                            teacher
                          )
                        }
                        disabled={
                          sending ||
                          requestSent
                        }
                      >
                        {sending
                          ? "Sending..."
                          : requestSent
                          ? "Request Sent ✓"
                          : "Send Skill Request"}
                      </button>

                    </div>
                  );
                })}

              </div>
            )}
        </section>
      )}
    </div>
  );
}

export default Skills;