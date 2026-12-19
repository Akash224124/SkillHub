import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";

const API_URL = "http://localhost:5000";
const FILTERS = [
  { value: "all", label: "All" },
  { value: "not-started", label: "Not Started" },
  { value: "in-progress", label: "In Progress" },
  { value: "completed", label: "Completed" },
];

const emptyDraft = () => ({
  title: "",
  description: "",
  targetDate: "",
  progress: 0,
  milestones: [],
});

function calculateMilestoneProgress(milestones) {
  if (!milestones.length) return null;
  const completed = milestones.filter((milestone) => milestone.completed).length;
  return Math.round((completed / milestones.length) * 100);
}

function formatTargetDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(date);
}

function LearningGoals() {
  const [goals, setGoals] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [success, setSuccess] = useState("");
  const [formMode, setFormMode] = useState(null);
  const [activeGoal, setActiveGoal] = useState(null);
  const [draft, setDraft] = useState(emptyDraft);
  const [saving, setSaving] = useState(false);

  const requestGoals = useCallback(async (signal) => {
    const token = localStorage.getItem("token");
    const response = await axios.get(`${API_URL}/api/goals`, {
      headers: { Authorization: `Bearer ${token}` },
      signal,
    });
    return response.data.goals;
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    requestGoals(controller.signal)
      .then((nextGoals) => setGoals(nextGoals))
      .catch((error) => {
        if (error.code === "ERR_CANCELED") return;
        console.error("Learning goals load failed:", error);
        setLoadError(
          error.response?.data?.message || "We couldn't load your learning goals.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [requestGoals]);

  const retryLoadingGoals = async () => {
    setLoading(true);
    setLoadError("");
    try {
      setGoals(await requestGoals());
    } catch (error) {
      console.error("Learning goals load failed:", error);
      setLoadError(
        error.response?.data?.message || "We couldn't load your learning goals.",
      );
    } finally {
      setLoading(false);
    }
  };

  const summary = useMemo(() => {
    const completed = goals.filter((goal) => goal.status === "completed").length;
    const inProgress = goals.filter((goal) => goal.status === "in-progress").length;
    const overall = goals.length
      ? Math.round(goals.reduce((total, goal) => total + goal.progress, 0) / goals.length)
      : 0;
    return { total: goals.length, inProgress, completed, overall };
  }, [goals]);

  const counts = useMemo(
    () =>
      goals.reduce(
        (result, goal) => {
          result[goal.status] += 1;
          return result;
        },
        { all: goals.length, "not-started": 0, "in-progress": 0, completed: 0 },
      ),
    [goals],
  );

  const visibleGoals = goals.filter(
    (goal) => filter === "all" || goal.status === filter,
  );

  const closeForm = () => {
    if (saving) return;
    setFormMode(null);
    setActiveGoal(null);
    setActionError("");
  };

  const openCreate = () => {
    setDraft(emptyDraft());
    setActiveGoal(null);
    setActionError("");
    setFormMode("create");
  };

  const openGoalForm = (goal, mode) => {
    setDraft({
      title: goal.title,
      description: goal.description || "",
      targetDate: goal.targetDate ? goal.targetDate.slice(0, 10) : "",
      progress: goal.progress,
      milestones: (goal.milestones || []).map((milestone) => ({
        title: milestone.title,
        completed: milestone.completed,
      })),
    });
    setActiveGoal(goal);
    setActionError("");
    setFormMode(mode);
  };

  const saveGoal = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setActionError("");
    setSuccess("");

    const payload =
      formMode === "progress"
        ? { progress: Number(draft.progress), milestones: draft.milestones }
        : {
            title: draft.title.trim(),
            description: draft.description.trim(),
            targetDate: draft.targetDate || null,
            progress: Number(draft.progress),
            milestones: draft.milestones,
          };

    try {
      const token = localStorage.getItem("token");
      const config = { headers: { Authorization: `Bearer ${token}` } };
      if (formMode === "create") {
        const response = await axios.post(`${API_URL}/api/goals`, payload, config);
        setGoals((current) => [response.data.goal, ...current]);
        setSuccess("Your learning goal has been added.");
      } else {
        const response = await axios.patch(
          `${API_URL}/api/goals/${activeGoal._id}`,
          payload,
          config,
        );
        setGoals((current) =>
          current.map((goal) =>
            goal._id === response.data.goal._id ? response.data.goal : goal,
          ),
        );
        setSuccess(
          formMode === "progress"
            ? "Your progress has been updated."
            : "Your learning goal has been updated.",
        );
      }
      setFormMode(null);
      setActiveGoal(null);
    } catch (error) {
      console.error("Learning goal save failed:", error);
      setActionError(
        error.response?.data?.message || "We couldn't save this learning goal.",
      );
    } finally {
      setSaving(false);
    }
  };

  const deleteGoal = async (goal) => {
    if (!window.confirm(`Delete "${goal.title}"? This can't be undone.`)) return;
    setActionError("");
    setSuccess("");
    try {
      const token = localStorage.getItem("token");
      await axios.delete(`${API_URL}/api/goals/${goal._id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setGoals((current) => current.filter((item) => item._id !== goal._id));
      setSuccess("Learning goal deleted.");
    } catch (error) {
      console.error("Learning goal deletion failed:", error);
      setActionError(
        error.response?.data?.message || "We couldn't delete this learning goal.",
      );
    }
  };

  const updateMilestone = (index, changes) => {
    setDraft((current) => {
      const milestones = current.milestones.map((milestone, itemIndex) =>
        itemIndex === index ? { ...milestone, ...changes } : milestone,
      );
      const milestoneProgress = calculateMilestoneProgress(milestones);
      return {
        ...current,
        milestones,
        progress: milestoneProgress ?? 0,
      };
    });
  };

  const addMilestone = () => {
    if (draft.milestones.length >= 30) return;
    setDraft((current) => {
      const milestones = [...current.milestones, { title: "", completed: false }];
      return {
        ...current,
        milestones,
        progress: calculateMilestoneProgress(milestones) ?? 0,
      };
    });
  };

  const removeMilestone = (index) => {
    setDraft((current) => {
      const milestones = current.milestones.filter((_, itemIndex) => itemIndex !== index);
      const milestoneProgress = calculateMilestoneProgress(milestones);
      return {
        ...current,
        milestones,
        progress: milestoneProgress ?? 0,
      };
    });
  };

  return (
    <main className="goal-tracker">
      <header className="goal-page-header">
        <div>
          <p className="goal-eyebrow">YOUR NEXT CHAPTER</p>
          <h1>My Learning Journey</h1>
          <p>Set goals, track progress, and celebrate what you learn.</p>
        </div>
        <button className="goal-primary-button" type="button" onClick={openCreate}>
          <span aria-hidden="true">＋</span> Add Learning Goal
        </button>
      </header>

      {actionError && <p className="goal-alert goal-alert-error" role="alert">{actionError}</p>}
      {success && <p className="goal-alert goal-alert-success" role="status">{success}</p>}

      <section className="goal-summary-grid" aria-label="Learning goal summary">
        <article className="goal-summary-card">
          <span className="goal-summary-icon" aria-hidden="true">◇</span>
          <span>Total goals</span>
          <strong>{loading ? "—" : summary.total}</strong>
        </article>
        <article className="goal-summary-card">
          <span className="goal-summary-icon" aria-hidden="true">↗</span>
          <span>In progress</span>
          <strong>{loading ? "—" : summary.inProgress}</strong>
        </article>
        <article className="goal-summary-card">
          <span className="goal-summary-icon" aria-hidden="true">✓</span>
          <span>Completed</span>
          <strong>{loading ? "—" : summary.completed}</strong>
        </article>
        <article className="goal-summary-card goal-summary-completion">
          <span className="goal-summary-icon" aria-hidden="true">◎</span>
          <span>Overall completion</span>
          <strong>{loading ? "—" : `${summary.overall}%`}</strong>
        </article>
      </section>

      <section className="goal-list-section" aria-labelledby="goal-list-title">
        <div className="goal-list-heading">
          <div>
            <p className="goal-eyebrow">SMALL STEPS, BIG GROWTH</p>
            <h2 id="goal-list-title">Your learning goals</h2>
          </div>
          <div className="goal-filters" aria-label="Filter learning goals">
            {FILTERS.map((item) => (
              <button
                type="button"
                key={item.value}
                className={filter === item.value ? "active" : ""}
                aria-pressed={filter === item.value}
                onClick={() => setFilter(item.value)}
              >
                {item.label}<span>{counts[item.value]}</span>
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="goal-state-card" role="status">
            <span className="goal-loading-mark" aria-hidden="true" />
            <p>Loading your learning journey…</p>
          </div>
        ) : loadError ? (
          <div className="goal-state-card goal-state-error" role="alert">
            <h3>We couldn't load your goals</h3>
            <p>{loadError}</p>
            <button
              type="button"
              className="goal-secondary-button"
              onClick={retryLoadingGoals}
            >
              Try again
            </button>
          </div>
        ) : goals.length === 0 ? (
          <div className="goal-state-card goal-empty-state">
            <span className="goal-empty-icon" aria-hidden="true">✳</span>
            <h3>Your next skill starts with a goal</h3>
            <p>Choose something you’d love to learn and take the first step today.</p>
            <button type="button" className="goal-primary-button" onClick={openCreate}>
              Add your first goal
            </button>
          </div>
        ) : visibleGoals.length === 0 ? (
          <div className="goal-state-card">
            <h3>No {FILTERS.find((item) => item.value === filter)?.label.toLowerCase()} goals</h3>
            <p>Try another filter to see more of your learning journey.</p>
          </div>
        ) : (
          <div className="goal-card-grid">
            {visibleGoals.map((goal) => {
              const completedMilestones = (goal.milestones || []).filter(
                (milestone) => milestone.completed,
              ).length;
              const targetDate = formatTargetDate(goal.targetDate);
              return (
                <article className="learning-goal-card" key={goal._id}>
                  <div className="learning-goal-top">
                    <span className={`goal-status goal-status-${goal.status}`}>
                      {goal.status.replace("-", " ")}
                    </span>
                    {targetDate && <span className="goal-target-date">Target · {targetDate}</span>}
                  </div>
                  <h3>{goal.title}</h3>
                  {goal.description && <p className="goal-description">{goal.description}</p>}
                  <div className="goal-progress-heading">
                    <span>Progress</span><strong>{goal.progress}%</strong>
                  </div>
                  <div
                    className="goal-progress-track"
                    role="progressbar"
                    aria-label={`${goal.title} progress`}
                    aria-valuemin="0"
                    aria-valuemax="100"
                    aria-valuenow={goal.progress}
                  >
                    <span style={{ width: `${goal.progress}%` }} />
                  </div>
                  {goal.milestones?.length > 0 && (
                    <div className="goal-milestone-summary">
                      <span>Learning steps</span>
                      <strong>{completedMilestones} of {goal.milestones.length} complete</strong>
                      <ul>
                        {goal.milestones.map((milestone) => (
                          <li className={milestone.completed ? "milestone-done" : ""} key={milestone._id || milestone.title}>
                            <span aria-hidden="true">{milestone.completed ? "✓" : "○"}</span>
                            {milestone.title}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="goal-card-actions">
                    <button type="button" className="goal-update-button" onClick={() => openGoalForm(goal, "progress")}>
                      Update progress
                    </button>
                    <button type="button" onClick={() => openGoalForm(goal, "edit")}>Edit</button>
                    <button type="button" className="goal-delete-button" onClick={() => deleteGoal(goal)}>
                      Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {formMode && (
        <div
          className="goal-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeForm();
          }}
        >
          <section
            className="goal-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="goal-form-title"
          >
            <div className="goal-modal-heading">
              <div>
                <p className="goal-eyebrow">
                  {formMode === "create" ? "MAKE IT HAPPEN" : formMode === "progress" ? "KEEP GOING" : "REFINE YOUR PLAN"}
                </p>
                <h2 id="goal-form-title">
                  {formMode === "create" ? "Add a learning goal" : formMode === "progress" ? "Update progress" : "Edit learning goal"}
                </h2>
              </div>
              <button type="button" className="goal-modal-close" aria-label="Close form" onClick={closeForm}>×</button>
            </div>

            <form onSubmit={saveGoal}>
              {formMode !== "progress" && (
                <>
                  <label className="goal-form-field">
                    Goal title <span aria-hidden="true">*</span>
                    <input
                      autoFocus
                      required
                      maxLength="120"
                      value={draft.title}
                      onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
                      placeholder="e.g. Learn the fundamentals of Python"
                    />
                  </label>
                  <label className="goal-form-field">
                    Description <span className="goal-optional-label">Optional</span>
                    <textarea
                      rows="3"
                      maxLength="1000"
                      value={draft.description}
                      onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))}
                      placeholder="What would you like to be able to do?"
                    />
                  </label>
                  <label className="goal-form-field">
                    Target date <span className="goal-optional-label">Optional</span>
                    <input
                      type="date"
                      value={draft.targetDate}
                      onChange={(event) => setDraft((current) => ({ ...current, targetDate: event.target.value }))}
                    />
                  </label>
                </>
              )}

              {draft.milestones.length === 0 && (
                <label className="goal-form-field goal-progress-field">
                  <span className="goal-form-label-row">
                    Progress <strong>{draft.progress}%</strong>
                  </span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={draft.progress}
                    onChange={(event) => setDraft((current) => ({ ...current, progress: Number(event.target.value) }))}
                    aria-label="Goal progress percentage"
                  />
                  <span className="goal-form-help">At 100%, this goal is marked completed. Set it below 100% to reopen it.</span>
                </label>
              )}

              {draft.milestones.length > 0 && (
                <div className="goal-progress-field">
                  <span className="goal-form-label-row">
                    Progress <strong>{draft.progress}%</strong>
                  </span>
                  <div className="goal-progress-track" role="progressbar" aria-label="Calculated goal progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow={draft.progress}>
                    <span style={{ width: `${draft.progress}%` }} />
                  </div>
                  <span className="goal-form-help">Progress updates automatically as learning steps are selected.</span>
                </div>
              )}

              <fieldset className="goal-milestone-fields">
                  <legend>Learning steps <span className="goal-optional-label">Optional</span></legend>
                  {draft.milestones.map((milestone, index) => (
                    <div className="goal-milestone-editor" key={`milestone-${index}`}>
                      <input
                        type="checkbox"
                        checked={milestone.completed}
                        onChange={(event) => updateMilestone(index, { completed: event.target.checked })}
                        aria-label={`Mark step ${index + 1} complete`}
                      />
                      <input
                        type="text"
                        maxLength="120"
                        required
                        value={milestone.title}
                        onChange={(event) => updateMilestone(index, { title: event.target.value })}
                        placeholder={`Learning step ${index + 1}`}
                        aria-label={`Learning step ${index + 1}`}
                      />
                      <button type="button" onClick={() => removeMilestone(index)} aria-label={`Remove learning step ${index + 1}`}>×</button>
                    </div>
                  ))}
                  {draft.milestones.length < 30 && (
                    <button type="button" className="goal-add-milestone" onClick={addMilestone}>＋ Add a learning step</button>
                  )}
                </fieldset>

              {actionError && <p className="goal-alert goal-alert-error" role="alert">{actionError}</p>}
              <div className="goal-form-actions">
                <button type="button" className="goal-secondary-button" onClick={closeForm} disabled={saving}>Cancel</button>
                <button type="submit" className="goal-primary-button" disabled={saving}>
                  {saving ? "Saving…" : formMode === "create" ? "Create goal" : formMode === "progress" ? "Save progress" : "Save changes"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

export default LearningGoals;
