import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";

const skillCards = [
  {
    name: "JavaScript",
    category: "Programming",
    icon: "⌘",
    description: "Create interactive experiences for the web.",
  },
  {
    name: "React",
    category: "Programming",
    icon: "⚛",
    description: "Build interfaces from reusable components.",
  },
  {
    name: "Python",
    category: "Programming",
    icon: "⌁",
    description: "Explore coding, automation, and data.",
  },
  {
    name: "UI/UX Design",
    category: "Design",
    icon: "✳",
    description: "Design thoughtful, easy-to-use products.",
  },
  {
    name: "Photography",
    category: "Creative",
    icon: "◉",
    description: "Learn to tell stories through images.",
  },
  {
    name: "English",
    category: "Language",
    icon: "文",
    description: "Practice language skills with another learner.",
  },
];

const featuredSkillQueries = ["JavaScript", "React", "Python"];

const learningSteps = [
  {
    number: "01",
    icon: "◎",
    title: "Create your account",
    description: "Join SkillHub and set up your learning profile.",
    to: "/register",
  },
  {
    number: "02",
    icon: "↗",
    title: "Share your skills",
    description: "Add what you can teach and what you want to learn.",
    to: "/edit-profile",
  },
  {
    number: "03",
    icon: "⌕",
    title: "Find your match",
    description: "Explore skills and find people who can teach them.",
    to: "/skills",
  },
  {
    number: "04",
    icon: "↔",
    title: "Connect and learn",
    description: "Send a request, chat, and learn together.",
    to: "/requests",
  },
];

function Home() {
  const [featuredTeachers, setFeaturedTeachers] = useState([]);
  const [loadingTeachers, setLoadingTeachers] = useState(true);
  const [teacherError, setTeacherError] = useState("");
  const isAuthenticated = Boolean(localStorage.getItem("token"));

  useEffect(() => {
    let isCurrent = true;

    const loadFeaturedTeachers = async () => {
      const results = await Promise.allSettled(
        featuredSkillQueries.map((skill) =>
          axios.get(
            `http://localhost:5000/api/users/teachers?skill=${encodeURIComponent(skill)}`,
          ),
        ),
      );

      if (!isCurrent) return;

      const teachersById = new Map();
      let successfulQueries = 0;

      results.forEach((result, index) => {
        if (result.status !== "fulfilled") return;
        successfulQueries += 1;

        const matchingSkill = featuredSkillQueries[index];
        result.value.data.forEach((teacher) => {
          const id = String(teacher._id);
          const existingTeacher = teachersById.get(id);
          if (existingTeacher) {
            existingTeacher.matchingSkills.add(matchingSkill);
          } else {
            teachersById.set(id, {
              ...teacher,
              matchingSkills: new Set([matchingSkill]),
            });
          }
        });
      });

      if (successfulQueries === 0) {
        setTeacherError("Featured teachers are unavailable right now.");
      } else {
        setFeaturedTeachers(
          Array.from(teachersById.values()).map((teacher) => ({
            ...teacher,
            matchingSkills: [...teacher.matchingSkills],
          })),
        );
      }

      setLoadingTeachers(false);
    };

    loadFeaturedTeachers().catch((error) => {
      console.error("Load featured teachers error:", error);
      if (isCurrent) {
        setTeacherError("Featured teachers are unavailable right now.");
        setLoadingTeachers(false);
      }
    });

    return () => {
      isCurrent = false;
    };
  }, []);

  useEffect(() => {
    const revealElements = document.querySelectorAll("[data-home-reveal]");
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !("IntersectionObserver" in window)
    ) {
      revealElements.forEach((element) => element.classList.add("is-visible"));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 },
    );

    revealElements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  return (
    <main className="skillhub-home-new home-redesign">
      <section className="home-hero">
        <div className="home-hero-left">
          <div className="home-badge">
            <span aria-hidden="true" />
            A COMMUNITY BUILT ON SHARED KNOWLEDGE
          </div>

          <h1>
            Exchange Skills,
            <br />
            <span>Grow Together</span>
          </h1>

          <p>
            Share what you know, discover what you love, and grow together
            through meaningful skill exchange.
          </p>

          <div className="home-buttons">
            <Link to="/skills" className="home-primary-btn">
              Find a Teacher <span aria-hidden="true">→</span>
            </Link>
            <Link
              to={isAuthenticated ? "/edit-profile" : "/skills"}
              className="home-secondary-btn"
            >
              Explore My Skills
            </Link>
          </div>

          {!isAuthenticated && (
            <p className="home-join-note">
              New to SkillHub? <Link to="/register">Create your free account</Link>
            </p>
          )}

          <div className="home-hero-note">
            <span aria-hidden="true">✳</span>
            Learn from someone. Teach someone. Grow together.
          </div>
        </div>

        <div className="hero-image">
          <img
            src="/images/skillhub-girl.png"
            alt="A SkillHub learner studying on a laptop"
          />
        </div>
      </section>

      <section className="home-skills home-category-section" data-home-reveal>
        <div className="home-section-heading">
          <div>
            <p className="home-section-label">A WORLD OF SHARED KNOWLEDGE</p>
            <h2>Explore Skills</h2>
            <p>Choose a starting point and find someone ready to share.</p>
          </div>
          <Link to="/skills" className="home-discover-all">
            Browse all skills <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="home-category-grid">
          {skillCards.map((skill) => (
            <Link
              className="home-category-card"
              key={skill.name}
              to={`/teachers?skill=${encodeURIComponent(skill.name)}`}
            >
              <span className="home-category-icon" aria-hidden="true">
                {skill.icon}
              </span>
              <span className="home-category-type">{skill.category}</span>
              <strong>{skill.name}</strong>
              <span className="home-category-description">{skill.description}</span>
              <span className="home-category-link">
                Find a teacher <span aria-hidden="true">↗</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="home-community" data-home-reveal>
        <div className="home-section-heading">
          <div>
            <p className="home-section-label">REAL PEOPLE, SHARED KNOWLEDGE</p>
            <h2>Learn From Our Community</h2>
            <p>Meet members who are sharing these skills on SkillHub.</p>
          </div>
          <Link to="/skills" className="home-discover-all">
            Find your teacher <span aria-hidden="true">→</span>
          </Link>
        </div>

        {loadingTeachers ? (
          <div className="home-teacher-grid" aria-label="Loading teachers">
            {[1, 2, 3].map((item) => (
              <div className="home-teacher-skeleton" key={item} aria-hidden="true" />
            ))}
          </div>
        ) : teacherError ? (
          <div className="home-teacher-state" role="status">
            <p>{teacherError}</p>
            <Link to="/skills">Explore skills instead →</Link>
          </div>
        ) : featuredTeachers.length ? (
          <div className="home-teacher-grid">
            {featuredTeachers.slice(0, 3).map((teacher) => {
              const featuredSkill = teacher.matchingSkills[0];
              const imageUrl = teacher.profileImage
                ? teacher.profileImage.startsWith("http")
                  ? teacher.profileImage
                  : `http://localhost:5000${teacher.profileImage}`
                : null;

              return (
                <article className="home-teacher-card" key={teacher._id}>
                  <div className="home-teacher-card-top">
                    {imageUrl ? (
                      <img src={imageUrl} alt="" className="home-teacher-avatar" />
                    ) : (
                      <span className="home-teacher-avatar home-teacher-initial">
                        {teacher.name?.charAt(0).toUpperCase() || "S"}
                      </span>
                    )}
                    <span className="home-teacher-available">
                      <span aria-hidden="true" /> SkillHub member
                    </span>
                  </div>
                  <h3>{teacher.name || "SkillHub member"}</h3>
                  <p>
                    {teacher.bio ||
                      "Ready to share knowledge with the SkillHub community."}
                  </p>
                  <div className="home-teacher-skills">
                    {(teacher.skillsToTeach || []).slice(0, 4).map((item) => (
                      <span key={item}>{item}</span>
                    ))}
                  </div>
                  <Link
                    to={`/teachers?skill=${encodeURIComponent(featuredSkill)}`}
                    className="home-teacher-link"
                  >
                    Find a teacher <span aria-hidden="true">→</span>
                  </Link>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="home-teacher-state">
            <p>
              No teachers are listed for these featured skills yet. Explore the
              directory to find other skills.
            </p>
            <Link to="/skills">Explore all skills →</Link>
          </div>
        )}
      </section>

      <section className="home-process" data-home-reveal>
        <div className="home-section-label">HOW SKILLHUB WORKS</div>
        <div className="home-process-heading">
          <h2>
            A small step can start
            <br />
            <span>a big exchange.</span>
          </h2>
          <p>
            From joining the community to learning together, your next
            connection starts here.
          </p>
        </div>

        <div className="home-process-grid home-process-grid-four">
          {learningSteps.map((step) => (
            <article className="home-process-card" key={step.number}>
              <span className="process-number">{step.number}</span>
              <div className="process-icon" aria-hidden="true">
                {step.icon}
              </div>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="home-final" data-home-reveal>
        <div className="home-final-small">YOUR NEXT CHAPTER STARTS HERE</div>
        <h2>
          What will you
          <br />
          <span>learn today?</span>
        </h2>
        <p>
          Find a skill that sparks your curiosity, or share something you know
          with the SkillHub community.
        </p>
        <Link
          to={isAuthenticated ? "/skills" : "/register"}
          className="home-final-btn"
        >
          {isAuthenticated ? "Find your next skill" : "Join SkillHub"}
          <span aria-hidden="true">→</span>
        </Link>
      </section>

      <footer className="home-footer">
        <Link to="/" className="footer-logo" aria-label="SkillHub home">
          <img
            className="footer-logo-image"
            src="/image/skillhub-logo.png"
            alt="SkillHub logo"
          />
          <span className="footer-logo-text">Skill<span>Hub</span></span>
        </Link>
        <div className="footer-text">Learn something. Share something.</div>
        <nav className="footer-links" aria-label="Footer navigation">
          <Link to="/">Home</Link>
          <Link to="/skills">Skills</Link>
          <Link to="/requests">Requests</Link>
          <Link to="/chat">Chat</Link>
        </nav>
      </footer>
    </main>
  );
}

export default Home;
