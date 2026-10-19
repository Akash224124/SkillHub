import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import axios from "axios";

function Teachers() {
  const [searchParams] = useSearchParams();
  const skill = searchParams.get("skill");

  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(null);

  useEffect(() => {
    const findTeachers = async () => {
      if (!skill) {
        setLoading(false);
        return;
      }

      try {
        const response = await axios.get(
          `http://10.116.157.62:5000/api/users/teachers?skill=${encodeURIComponent(
            skill
          )}`
        );

        setTeachers(response.data);
      } catch (error) {
        console.error("Find teachers error:", error);
        setTeachers([]);
      } finally {
        setLoading(false);
      }
    };

    findTeachers();
  }, [skill]);

  const sendSkillRequest = async (teacher) => {
    try {
      const token = localStorage.getItem("token");

      if (!token) {
        alert("Please login first.");
        return;
      }

      setSending(teacher._id);

      await axios.post(
      "http://10.116.157.62:5000/api/requests"
      ,{
          receiver: teacher._id,
          skill: skill,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      alert(`Skill request sent to ${teacher.name}!`);
    } catch (error) {
      console.error("Send request error:", error);

      alert(
        error.response?.data?.message ||
          "Failed to send skill request."
      );
    } finally {
      setSending(null);
    }
  };

  return (
    <div className="skills-page">
      <div className="skills-hero">
        <div>
          <p className="dashboard-eyebrow">TEACHERS</p>

          <h1>Find Teachers</h1>

          <p>
            People who can teach you{" "}
            <strong>{skill || "this skill"}</strong>.
          </p>
        </div>
      </div>

      {loading && (
        <div className="teachers-empty">
          <div>⏳</div>
          <h3>Finding teachers...</h3>
          <p>Please wait.</p>
        </div>
      )}

      {!loading && teachers.length === 0 && (
        <div className="teachers-empty">
          <div>👨‍🏫</div>
          <h3>No teachers found</h3>
          <p>
            No users are currently teaching {skill}.
          </p>
        </div>
      )}

      {!loading && teachers.length > 0 && (
        <div className="teachers-grid">
          {teachers.map((teacher) => (
            <div className="teacher-card" key={teacher._id}>
              <div className="teacher-avatar">
                {teacher.profileImage ? (
                  <img
                    src={teacher.profileImage}
                    alt={teacher.name}
                  />
                ) : (
                  teacher.name?.charAt(0).toUpperCase()
                )}
              </div>

              <h3>{teacher.name}</h3>

              <p className="teacher-email">
                {teacher.email}
              </p>

              <p className="teacher-bio">
                {teacher.bio ||
                  "Ready to share knowledge with the SkillHub community."}
              </p>

              <div className="teacher-skills">
                <span>{skill}</span>
              </div>

              <button
                className="skill-card-button"
                type="button"
                onClick={() => sendSkillRequest(teacher)}
                disabled={sending === teacher._id}
              >
                {sending === teacher._id
                  ? "Sending..."
                  : "Send Skill Request →"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Teachers;