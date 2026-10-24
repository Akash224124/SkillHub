import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import axios from "axios";

const skillGuides = {
  javascript: {
    description:
      "Build the foundations of interactive web pages and modern applications.",
    level: "Beginner to intermediate",
    outcome: "Create interactive pages and work confidently with browser data.",
    modules: [
      {
        title: "JavaScript foundations",
        subtopics: ["Variables and data types", "Operators and conditions", "Loops"],
      },
      {
        title: "Functions and data",
        subtopics: ["Function parameters", "Arrays and objects", "Array methods"],
      },
      {
        title: "Browser interactions",
        subtopics: ["DOM selection", "Events and forms", "Updating page content"],
      },
      {
        title: "Async JavaScript",
        subtopics: ["Promises", "async/await", "Fetching API data"],
      },
    ],
    videoId: "W6NZfCO5SIk",
  },
  react: {
    description:
      "Learn to create reusable interfaces and build responsive web experiences.",
    level: "Beginner to intermediate",
    outcome: "Build a component-based app that responds to user input and data.",
    modules: [
      {
        title: "React essentials",
        subtopics: ["JSX", "Components", "Props and composition"],
      },
      {
        title: "Interactive state",
        subtopics: ["useState", "Event handling", "Rendering lists"],
      },
      {
        title: "Effects and data",
        subtopics: ["useEffect", "Loading API data", "Handling errors"],
      },
      {
        title: "Building an interface",
        subtopics: ["Forms", "Reusable UI", "Responsive styling"],
      },
    ],
    videoId: "SqcY0GlETPk",
  },
  python: {
    description:
      "Get started with a versatile language used for automation, apps, and data.",
    level: "Beginner to intermediate",
    outcome: "Write useful scripts and organize a small Python project.",
    modules: [
      {
        title: "Python basics",
        subtopics: ["Variables and types", "Input and output", "Operators"],
      },
      {
        title: "Control flow",
        subtopics: ["Conditions", "For and while loops", "Error handling"],
      },
      {
        title: "Working with data",
        subtopics: ["Lists and dictionaries", "Strings", "Reading and writing files"],
      },
      {
        title: "Functions and projects",
        subtopics: ["Defining functions", "Modules", "Building a small script"],
      },
    ],
    videoId: "kqtD5dpn9C8",
  },
  "ui/ux design": {
    description:
      "Practice turning user needs into clear, accessible digital experiences.",
    level: "Beginner to intermediate",
    outcome: "Turn a user problem into a tested, accessible interface prototype.",
    modules: [
      {
        title: "Understand the user",
        subtopics: ["User interviews", "Personas", "Defining user needs"],
      },
      {
        title: "Plan the experience",
        subtopics: ["User journeys", "Information architecture", "Task flows"],
      },
      {
        title: "Design the interface",
        subtopics: ["Wireframes", "Visual hierarchy", "Color and typography"],
      },
      {
        title: "Prototype and test",
        subtopics: ["Interactive prototypes", "Usability testing", "Accessibility checks"],
      },
    ],
    videoId: "ODpB9-MCa5s",
  },
  photography: {
    description:
      "Explore the techniques behind thoughtful, well-composed photographs.",
    level: "Beginner to intermediate",
    outcome: "Make intentional photos using light, composition, and camera settings.",
    modules: [
      {
        title: "Exposure and camera controls",
        subtopics: ["Aperture", "Shutter speed", "ISO and exposure balance"],
      },
      {
        title: "Focus and lenses",
        subtopics: ["Focus modes", "Depth of field", "Choosing a focal length"],
      },
      {
        title: "Composition",
        subtopics: ["Framing", "Leading lines", "Perspective and visual balance"],
      },
      {
        title: "Working with light",
        subtopics: ["Natural light", "Direction and softness", "Basic editing"],
      },
    ],
    videoId: "V7z7BAZdt2M",
  },
  english: {
    description:
      "Build confidence in everyday English through conversation and practice.",
    level: "Beginner to intermediate",
    outcome: "Communicate more comfortably in everyday conversations.",
    modules: [
      {
        title: "Everyday conversation",
        subtopics: ["Introductions", "Asking questions", "Common expressions"],
      },
      {
        title: "Vocabulary and grammar",
        subtopics: ["Useful word groups", "Sentence patterns", "Verb tenses"],
      },
      {
        title: "Listening and pronunciation",
        subtopics: ["Listening for key ideas", "Word stress", "Clear pronunciation"],
      },
      {
        title: "Practice with confidence",
        subtopics: ["Role-play situations", "Speaking fluently", "Giving opinions"],
      },
    ],
    videoId: "VfEnAUDUBz0",
  },
};

function Teachers({ smartMatches = false }) {
  const [searchParams] = useSearchParams();
  const skill = searchParams.get("skill");

  const [teachers, setTeachers] = useState([]);
  const [matches, setMatches] = useState([]);
  const [availableSkills, setAvailableSkills] = useState([]);
  const [matchMode, setMatchMode] = useState("teacher");
  const [selectedMatchSkill, setSelectedMatchSkill] = useState("");
  const [matchPage, setMatchPage] = useState(1);
  const [matchPages, setMatchPages] = useState(0);
  const [matchRetry, setMatchRetry] = useState(0);
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchError, setMatchError] = useState("");
  const [searchText, setSearchText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const guide = skillGuides[skill?.toLowerCase()] || {
    description: `Build practical foundations in ${skill || "a new skill"} with a learning partner.`,
    level: "Beginner to intermediate",
    outcome: `Gain practical experience and build confidence in ${skill || "this skill"}.`,
    modules: [
      {
        title: "Start with the fundamentals",
        subtopics: ["Learn key terms", "Understand core concepts", "Explore useful tools"],
      },
      {
        title: "Practice the basics",
        subtopics: ["Follow guided examples", "Try focused exercises", "Review your progress"],
      },
      {
        title: "Apply what you learn",
        subtopics: ["Plan a small project", "Build step by step", "Share and improve your work"],
      },
    ],
  };

  useEffect(() => {
    if (smartMatches) return undefined;

    const findTeachers = async () => {
      if (!skill) {
        setTeachers([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      setErrorMessage("");
      try {
        const response = await axios.get(
          `http://localhost:5000/api/users/teachers?skill=${encodeURIComponent(
            skill
          )}`
        );

        setTeachers(response.data);
      } catch (error) {
        console.error("Find teachers error:", error);
        setTeachers([]);
        setErrorMessage(
          error.response?.data?.message || "Could not load teachers. Please try again.",
        );
      } finally {
        setLoading(false);
      }
    };

    findTeachers();
  }, [skill, smartMatches]);

  useEffect(() => {
    if (!smartMatches) return undefined;

    const controller = new AbortController();
    const findMatches = async () => {
      setMatchLoading(true);
      setMatchError("");
      try {
        const token = localStorage.getItem("token");
        const response = await axios.get(
          "http://localhost:5000/api/users/teachers/matches",
          {
            params: {
              mode: matchMode,
              skill: selectedMatchSkill || undefined,
              page: matchPage,
              limit: 12,
            },
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          },
        );
        setMatches(response.data.matches);
        setAvailableSkills(response.data.availableSkills);
        setMatchPages(response.data.pagination.pages);
      } catch (error) {
        if (error.code === "ERR_CANCELED") return;
        console.error("Smart skill matches load failed:", error);
        setMatches([]);
        setMatchError(
          error.response?.data?.message ||
            "Could not load skill matches. Please try again.",
        );
      } finally {
        if (!controller.signal.aborted) setMatchLoading(false);
      }
    };

    findMatches();
    return () => controller.abort();
  }, [smartMatches, matchMode, selectedMatchSkill, matchPage, matchRetry]);

  const sendSkillRequest = async (
    teacher,
    requestSkill = skill,
    exchangeMode = false,
  ) => {
    setStatusMessage("");
    try {
      const token = localStorage.getItem("token");

      if (!token) {
        alert("Please login first.");
        return;
      }

      setSending(teacher._id);

      await axios.post(
      "http://localhost:5000/api/requests"
      ,{
          receiver: teacher._id,
        skill: requestSkill,
        ...(exchangeMode && {
          message: `Smart Skill Match: potential exchange. ${teacher.explanation}`,
        }),
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setStatusMessage(`Request sent to ${teacher.name}.`);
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

  const filteredTeachers = teachers.filter((teacher) =>
    `${teacher.name || ""} ${teacher.email || ""} ${teacher.bio || ""} ${
      (teacher.skillsToTeach || []).join(" ")
    }`
      .toLowerCase()
      .includes(searchText.toLowerCase()),
  );

  if (smartMatches) {
    return (
      <main className="smart-matches-page">
        <header className="smart-matches-header">
          <div>
            <p className="match-eyebrow">SKILLHUB · SMART MATCHING</p>
            <h1>Smart Skill Matches</h1>
            <p>Find people whose real skills align with what you want to learn and share.</p>
          </div>
        </header>

        <section className="match-mode-panel" aria-label="Choose a matching mode">
          <div>
            <p className="match-eyebrow">WHAT ARE YOU LOOKING FOR?</p>
            <h2>Choose your match type</h2>
          </div>
          <div className="match-mode-options" role="group" aria-label="Matching mode">
            <button
              type="button"
              className={matchMode === "teacher" ? "active" : ""}
              aria-pressed={matchMode === "teacher"}
              onClick={() => {
                setMatchMode("teacher");
                setSelectedMatchSkill("");
                setMatchPage(1);
              }}
            >
              <strong>Find a Teacher</strong>
              <span>People who can teach skills you want to learn</span>
            </button>
            <button
              type="button"
              className={matchMode === "exchange" ? "active" : ""}
              aria-pressed={matchMode === "exchange"}
              onClick={() => {
                setMatchMode("exchange");
                setSelectedMatchSkill("");
                setMatchPage(1);
              }}
            >
              <strong>Find an Exchange Partner</strong>
              <span>People with complementary skills, prioritizing mutual learning</span>
            </button>
          </div>
        </section>
        <p className="match-scoring-note">
          Teacher scores are the percentage of your distinct learning skills
          they teach. For exchange matches with both directions available,
          one-way skill coverage contributes up to 70 points; reciprocal
          matches score 70 points plus up to 30 for total skill coverage. If
          your profile only lists one direction, that direction’s coverage is
          scored out of 100.
        </p>

        <div className="match-results-heading">
          <div>
            <p className="match-eyebrow">RANKED FOR YOU</p>
            <h2>{matchMode === "teacher" ? "Teachers for your learning goals" : "Your potential exchange partners"}</h2>
          </div>
          <label className="match-skill-filter">
            <span>Filter by your skill</span>
            <select
              value={selectedMatchSkill}
              onChange={(event) => {
                setSelectedMatchSkill(event.target.value);
                setMatchPage(1);
              }}
              disabled={availableSkills.length === 0}
            >
              <option value="">All matching skills</option>
              {availableSkills.map((availableSkill) => (
                <option key={availableSkill} value={availableSkill}>{availableSkill}</option>
              ))}
            </select>
          </label>
        </div>

        {statusMessage && <div className="teacher-success-message" role="status">{statusMessage}</div>}

        {matchLoading && (
          <div className="match-state" role="status">
            <span className="match-loading-mark" aria-hidden="true" />
            <p>Finding compatible SkillHub members…</p>
          </div>
        )}

        {!matchLoading && matchError && (
          <div className="match-state match-state-error" role="alert">
            <h2>We couldn’t load your matches</h2>
            <p>{matchError}</p>
            <button type="button" className="match-secondary-button" onClick={() => setMatchRetry((retry) => retry + 1)}>
              Try again
            </button>
          </div>
        )}

        {!matchLoading && !matchError && matches.length === 0 && (
          <div className="match-state">
            <span className="match-empty-icon" aria-hidden="true">◇</span>
            <h2>{availableSkills.length
              ? "No compatible matches yet"
              : "Add skills to your profile to get matched"}</h2>
            <p>{availableSkills.length
              ? "Try another skill filter, or check back as more people share their skills."
              : "List skills you can teach and want to learn to help us find the right people."}</p>
            {!availableSkills.length && (
              <Link to="/edit-profile" className="match-primary-button">Update my skills</Link>
            )}
          </div>
        )}

        {!matchLoading && !matchError && matches.length > 0 && (
          <div className="match-card-grid">
            {matches.map((match) => {
              const requestSkill =
                match.matchedSkills.theyCanTeach[0] ||
                match.matchedSkills.theyWantToLearn[0];
              const matchedSkills = [
                ...match.matchedSkills.theyCanTeach.map((item) => ({
                  key: `teach-${item}`,
                  text: `Can teach · ${item}`,
                })),
                ...match.matchedSkills.theyWantToLearn.map((item) => ({
                  key: `learn-${item}`,
                  text: `Wants to learn · ${item}`,
                })),
              ];
              return (
                <article className="smart-match-card" key={match._id}>
                  <div className="smart-match-card-heading">
                    <div className="match-avatar">
                      {typeof match.profileImage === "string" && match.profileImage ? (
                        <img
                          src={match.profileImage.startsWith("http")
                            ? match.profileImage
                            : `http://localhost:5000${match.profileImage}`}
                          alt=""
                        />
                      ) : match.name?.charAt(0)?.toUpperCase() || "S"}
                    </div>
                    <div className="smart-match-person">
                      <h3>{match.name}</h3>
                      <span>
                        {match.ratingCount
                          ? `★ ${Number(match.ratingAverage).toFixed(1)} · ${match.ratingCount} ${match.ratingCount === 1 ? "rating" : "ratings"}`
                          : "No ratings yet"}
                      </span>
                    </div>
                    <div className="match-score" aria-label={`${match.compatibilityScore}% compatible`}>
                      <strong>{match.compatibilityScore}%</strong>
                      <span>match</span>
                    </div>
                  </div>

                  <p className="smart-match-bio">
                    {match.bio || "A SkillHub member ready to learn and share."}
                  </p>

                  <div className="smart-match-reason">
                    <span aria-hidden="true">✦</span>
                    <p>{match.explanation}</p>
                  </div>

                  <div className="smart-match-skills" aria-label="Matched skills">
                    {matchedSkills.map((item) => <span key={item.key}>{item.text}</span>)}
                  </div>

                  <div className="smart-match-actions">
                    <Link to={`/users/${match._id}`} className="match-secondary-button">
                      View profile
                    </Link>
                    {match.matchedSkills.theyCanTeach.length > 0 && (
                      <Link
                        to={`/bookings?teacher=${encodeURIComponent(match._id)}&skill=${encodeURIComponent(match.matchedSkills.theyCanTeach[0])}`}
                        className="match-secondary-button"
                      >
                        Book session
                      </Link>
                    )}
                    <button
                      type="button"
                      className="match-primary-button"
                      onClick={() => sendSkillRequest(match, requestSkill, matchMode === "exchange")}
                      disabled={sending === match._id}
                    >
                      {sending === match._id
                        ? "Sending…"
                        : matchMode === "teacher"
                          ? "Send Request"
                          : "Start exchange request"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {!matchLoading && !matchError && matchPages > 1 && (
          <nav className="match-pagination" aria-label="Match result pages">
            <button type="button" onClick={() => setMatchPage((page) => Math.max(1, page - 1))} disabled={matchPage === 1}>
              Previous
            </button>
            <span>Page {matchPage} of {matchPages}</span>
            <button type="button" onClick={() => setMatchPage((page) => Math.min(matchPages, page + 1))} disabled={matchPage === matchPages}>
              Next
            </button>
          </nav>
        )}
      </main>
    );
  }

  return (
    <div className="skills-page">
      <div className="skills-hero">
        <div>
          <p className="dashboard-eyebrow">TEACHERS</p>

          <h1>{skill ? `Learn ${skill}` : "Find Teachers"}</h1>

          <p>
            People who can teach you{" "}
            <strong>{skill || "this skill"}</strong>.
          </p>
        </div>
      </div>

      {skill && (
        <section className="teacher-learning-guide" aria-labelledby="learning-guide-title">
          <div className="teacher-learning-copy">
            <p className="dashboard-eyebrow">YOUR LEARNING PATH</p>
            <h2 id="learning-guide-title">A little about {skill}</h2>
            <p>{guide.description}</p>
            <div className="teacher-learning-meta">
              <span><strong>Suggested level</strong>{guide.level}</span>
              <span><strong>Learning goal</strong>{guide.outcome}</span>
            </div>
          </div>
          <div className="teacher-video-panel">
            <span className="teacher-video-label">VIDEO LESSON</span>
            {guide.videoId ? (
              <iframe
                className="teacher-video-frame"
                src={`https://www.youtube-nocookie.com/embed/${guide.videoId}?rel=0`}
                title={`${skill} beginner tutorial`}
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <p className="teacher-video-unavailable">
                An embedded video is not available for this skill yet.
              </p>
            )}
          </div>
          <div className="teacher-learning-curriculum">
            <div className="teacher-curriculum-heading">
              <h3>Explore the learning path</h3>
              <p>Work through these topics at your own pace with help from a teacher.</p>
            </div>
            <ol className="teacher-learning-modules">
              {guide.modules.map((module, index) => (
                <li className="teacher-learning-module" key={module.title}>
                  <span className="teacher-module-number">{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <h4>{module.title}</h4>
                    <ul>
                      {module.subtopics.map((subtopic) => (
                        <li key={subtopic}>{subtopic}</li>
                      ))}
                    </ul>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      <div className="teacher-results-heading">
        <div>
          <p className="dashboard-eyebrow">LEARN TOGETHER</p>
          <h2>Teachers who can help</h2>
        </div>
        <Link to="/skills" className="skills-action skills-action-secondary">
          ← Back to skills
        </Link>
      </div>

      <div className="teacher-search-row">
        <label className="teacher-search-field">
          <span aria-hidden="true">⌕</span>
          <input
            type="search"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="Filter by name, skill, or bio"
            aria-label="Filter teachers"
          />
        </label>
      </div>

      {statusMessage && <div className="teacher-success-message" role="status">{statusMessage}</div>}
      {errorMessage && <div className="teacher-error-message" role="alert">{errorMessage}</div>}

      {loading && (
        <div className="teachers-empty">
          <div>⏳</div>
          <h3>Finding teachers...</h3>
          <p>Please wait.</p>
        </div>
      )}

      {!loading && !errorMessage && teachers.length === 0 && (
        <div className="teachers-empty">
          <div>👨‍🏫</div>
          <h3>No teachers found</h3>
          <p>
            No users are currently teaching {skill}.
          </p>
        </div>
      )}

      {!loading && teachers.length > 0 && filteredTeachers.length === 0 && (
        <div className="teachers-empty">
          <div aria-hidden="true">⌕</div>
          <h3>No matching teachers</h3>
          <p>Try a different name, skill, or keyword.</p>
        </div>
      )}

      {!loading && filteredTeachers.length > 0 && (
        <div className="teachers-grid">
          {filteredTeachers.map((teacher) => (
            <div className="teacher-card" key={teacher._id}>
              <div className="teacher-avatar">
                {teacher.profileImage ? (
                  <img
                    src={
                      teacher.profileImage?.startsWith("http")
                        ? teacher.profileImage
                        : `http://localhost:5000${teacher.profileImage}`
                    }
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

              <div
                className="teacher-rating"
                aria-label={
                  teacher.ratingCount
                    ? `${teacher.ratingAverage} out of 5 from ${teacher.ratingCount} ratings`
                    : "No ratings yet"
                }
              >
                {teacher.ratingCount ? (
                  <>
                    <span aria-hidden="true">★</span>
                    <strong>{Number(teacher.ratingAverage).toFixed(1)}</strong>
                    <span>
                      ({teacher.ratingCount}{" "}
                      {teacher.ratingCount === 1 ? "rating" : "ratings"})
                    </span>
                  </>
                ) : (
                  <span>No ratings yet</span>
                )}
              </div>

              <div className="teacher-skills">
                {(teacher.skillsToTeach || [skill]).map((teacherSkill) => (
                  <span key={teacherSkill}>{teacherSkill}</span>
                ))}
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
              {skill && (
                <Link
                  className="teacher-booking-link"
                  to={`/bookings?teacher=${encodeURIComponent(teacher._id)}&skill=${encodeURIComponent(skill)}`}
                >
                  Book a session
                </Link>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Teachers;