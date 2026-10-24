import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Link, useSearchParams } from "react-router-dom";

const API_URL = "http://localhost:5000";
const BOOKING_VIEWS = [
  { value: "upcoming", label: "Upcoming" },
  { value: "pending", label: "Pending" },
  { value: "past", label: "Past" },
  { value: "cancelled", label: "Cancelled / declined" },
  { value: "all", label: "All" },
];

function localDateTimeValue(date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60 * 1000);
  return local.toISOString().slice(0, 16);
}

function formatDateTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}

function BookingCard({ booking, currentUserId, busy, now, onStatusChange }) {
  const isRequester = String(booking.requester?._id) === String(currentUserId);
  const otherParticipant = isRequester ? booking.teacher : booking.requester;
  const mayComplete =
    booking.status === "confirmed" && new Date(booking.endAt).getTime() <= now;

  return (
    <article className="booking-card">
      <div className="booking-card-heading">
        <div>
          <p className="booking-card-eyebrow">{isRequester ? "TEACHER" : "LEARNER"}</p>
          <h3>{otherParticipant?.name || "SkillHub member"}</h3>
        </div>
        <span className={`booking-status booking-status-${booking.status}`}>
          {booking.status}
        </span>
      </div>
      <div className="booking-topic">
        <span aria-hidden="true">◇</span>
        <strong>{booking.skill}</strong>
        <span>{booking.durationMinutes} minutes</span>
      </div>
      <dl className="booking-details">
        <div>
          <dt>Starts</dt>
          <dd>{formatDateTime(booking.startAt)}</dd>
        </div>
        <div>
          <dt>Ends</dt>
          <dd>{formatDateTime(booking.endAt)}</dd>
        </div>
      </dl>
      {booking.message && <p className="booking-message">{booking.message}</p>}
      <div className="booking-card-actions">
        {booking.status === "pending" && !isRequester && (
          <>
            <button type="button" onClick={() => onStatusChange(booking, "confirmed")} disabled={busy}>
              {busy ? "Updating…" : "Accept"}
            </button>
            <button type="button" className="booking-secondary-action" onClick={() => onStatusChange(booking, "declined")} disabled={busy}>
              Decline
            </button>
          </>
        )}
        {["pending", "confirmed"].includes(booking.status) && (
          <button
            type="button"
            className="booking-cancel-action"
            onClick={() => onStatusChange(booking, "cancelled")}
            disabled={busy}
          >
            Cancel session
          </button>
        )}
        {mayComplete && (
          <button type="button" className="booking-secondary-action" onClick={() => onStatusChange(booking, "completed")} disabled={busy}>
            Mark completed
          </button>
        )}
      </div>
    </article>
  );
}

function Bookings() {
  const [searchParams, setSearchParams] = useSearchParams();
  const teacherId = searchParams.get("teacher") || "";
  const requestedSkill = searchParams.get("skill") || "";
  const [teacherResult, setTeacherResult] = useState(null);
  const teacher = teacherResult?.id === teacherId ? teacherResult.user : null;
  const teacherLoading = Boolean(teacherId) && teacherResult?.id !== teacherId;
  const teacherError =
    teacherResult?.id === teacherId ? teacherResult.error : "";
  const [view, setView] = useState("upcoming");
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyBookingId, setBusyBookingId] = useState("");
  const [startAt, setStartAt] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [message, setMessage] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);

  const currentUser = useMemo(
    () => JSON.parse(localStorage.getItem("user") || "{}"),
    [],
  );
  const currentUserId = currentUser._id || currentUser.id;
  const minimumStart = useMemo(() => {
    const nextAvailableSlot = new Date();
    nextAvailableSlot.setSeconds(0, 0);
    nextAvailableSlot.setMinutes(
      Math.floor(nextAvailableSlot.getMinutes() / 15) * 15 + 15,
    );
    return localDateTimeValue(nextAvailableSlot);
  }, []);
  const skillOptions = teacher?.skillsToTeach?.filter(
    (skill) => typeof skill === "string" && skill.trim(),
  ) || [];
  const [selectedSkill, setSelectedSkill] = useState(requestedSkill);

  const fetchBookings = useCallback(async (signal) => {
    const token = localStorage.getItem("token");
    const response = await axios.get(`${API_URL}/api/bookings`, {
      params: { view, page, limit: 12 },
      headers: { Authorization: `Bearer ${token}` },
      signal,
    });
    return response.data;
  }, [page, view]);

  useEffect(() => {
    const controller = new AbortController();
    fetchBookings(controller.signal)
      .then((data) => {
        setBookings(data.bookings);
        setPages(data.pagination.pages);
      })
      .catch((error) => {
        if (error.code === "ERR_CANCELED") return;
        console.error("Bookings load failed:", error);
        setLoadError(error.response?.data?.message || "Could not load your sessions.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [fetchBookings]);

  useEffect(() => {
    if (!teacherId) {
      return undefined;
    }

    const controller = new AbortController();
    const loadTeacher = async () => {
      try {
        const token = localStorage.getItem("token");
        const response = await axios.get(`${API_URL}/api/users/${teacherId}/profile`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        setTeacherResult({ id: teacherId, user: response.data.user, error: "" });
      } catch (error) {
        if (error.code === "ERR_CANCELED") return;
        console.error("Booking teacher profile load failed:", error);
        setTeacherResult({
          id: teacherId,
          user: null,
          error: error.response?.data?.message || "Could not load this teacher.",
        });
      }
    };
    loadTeacher();
    return () => controller.abort();
  }, [teacherId]);

  const refreshBookings = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const data = await fetchBookings();
      setBookings(data.bookings);
      setPages(data.pagination.pages);
    } catch (error) {
      console.error("Bookings load failed:", error);
      setLoadError(error.response?.data?.message || "Could not load your sessions.");
    } finally {
      setLoading(false);
    }
  };

  const submitBooking = async (event) => {
    event.preventDefault();
    if (!teacherId || !selectedSkill || !startAt || saving) return;
    setSaving(true);
    setActionError("");
    setSuccess("");
    try {
      const token = localStorage.getItem("token");
      const response = await axios.post(
        `${API_URL}/api/bookings`,
        {
          teacher: teacherId,
          skill: selectedSkill,
          startAt: new Date(startAt).toISOString(),
          durationMinutes: Number(durationMinutes),
          message: message.trim(),
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      setSuccess(response.data.warning
        ? `${response.data.message} ${response.data.warning}`
        : response.data.message);
      setStartAt("");
      setMessage("");
      setSearchParams({}, { replace: true });
      setView("pending");
      setPage(1);
    } catch (error) {
      console.error("Booking request failed:", error);
      setActionError(error.response?.data?.message || "Could not send the session request.");
    } finally {
      setSaving(false);
    }
  };

  const changeBookingStatus = async (booking, status) => {
    if (
      status === "cancelled" &&
      !window.confirm(`Cancel the ${booking.skill} session with ${booking.teacher?.name || booking.requester?.name || "this member"}?`)
    ) {
      return;
    }
    setBusyBookingId(booking._id);
    setActionError("");
    setSuccess("");
    try {
      const token = localStorage.getItem("token");
      const response = await axios.patch(
        `${API_URL}/api/bookings/${booking._id}/status`,
        { status },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      setSuccess(response.data.warning
        ? `${response.data.message} ${response.data.warning}`
        : response.data.message);
      await refreshBookings();
    } catch (error) {
      console.error("Booking status update failed:", error);
      setActionError(
        error.response?.data?.message || "Could not update this session. Refresh and try again.",
      );
    } finally {
      setBusyBookingId("");
    }
  };

  const chooseView = (nextView) => {
    setLoading(true);
    setView(nextView);
    setPage(1);
    setSuccess("");
    setActionError("");
  };
  const [renderTime] = useState(() => Date.now());

  return (
    <main className="bookings-page">
      <header className="bookings-header">
        <div>
          <p className="booking-eyebrow">LEARN TOGETHER</p>
          <h1>Session bookings</h1>
          <p>Request a time, confirm it together, and keep your learning sessions organized.</p>
        </div>
        <Link to="/smart-matches" className="booking-browse-link">Find a learning partner →</Link>
      </header>

      {success && <p className="booking-alert booking-alert-success" role="status">{success}</p>}
      {actionError && <p className="booking-alert booking-alert-error" role="alert">{actionError}</p>}

      {teacherId && (
        <section className="booking-form-panel" aria-labelledby="booking-form-title">
          <div className="booking-form-heading">
            <div>
              <p className="booking-eyebrow">SEND A SESSION REQUEST</p>
              <h2 id="booking-form-title">
                {teacherLoading ? "Loading teacher…" : `Request a session${teacher?.name ? ` with ${teacher.name}` : ""}`}
              </h2>
              <p>The teacher will need to confirm before the time is reserved.</p>
            </div>
            {teacher?.profileImage && (
              <img
                className="booking-teacher-image"
                src={teacher.profileImage.startsWith("http")
                  ? teacher.profileImage
                  : `${API_URL}${teacher.profileImage}`}
                alt=""
              />
            )}
          </div>

          {teacherError ? (
            <div className="booking-inline-error" role="alert">{teacherError}</div>
          ) : (
            <form className="booking-request-form" onSubmit={submitBooking}>
              <label>
                Skill or topic
                <select
                  value={selectedSkill}
                  onChange={(event) => setSelectedSkill(event.target.value)}
                  required
                  disabled={teacherLoading || skillOptions.length === 0}
                >
                  <option value="" disabled>Select a skill they teach</option>
                  {skillOptions.map((skill, index) => (
                    <option key={`${skill}-${index}`} value={skill.trim()}>{skill.trim()}</option>
                  ))}
                </select>
              </label>
              <label>
                Date and local start time
                <input
                  type="datetime-local"
                  value={startAt}
                  onChange={(event) => setStartAt(event.target.value)}
                  min={minimumStart}
                  step="900"
                  required
                />
                <small>Times are shown in your device’s local timezone.</small>
              </label>
              <label>
                Duration
                <select
                  value={durationMinutes}
                  onChange={(event) => setDurationMinutes(Number(event.target.value))}
                >
                  {[15, 30, 45, 60, 90, 120, 180].map((duration) => (
                    <option key={duration} value={duration}>
                      {duration < 60 ? `${duration} minutes` : `${duration / 60} hour${duration === 60 ? "" : "s"}`}
                    </option>
                  ))}
                </select>
              </label>
              <label className="booking-message-field">
                Message or learning objective <span>Optional</span>
                <textarea
                  rows="3"
                  maxLength="1000"
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="What would you like to focus on?"
                />
              </label>
              <p className="booking-time-note">
                Pending requests don’t reserve time. A time is reserved only
                after the teacher confirms; overlapping confirmed sessions
                cannot be accepted.
              </p>
              {actionError && <p className="booking-inline-error" role="alert">{actionError}</p>}
              <div className="booking-form-actions">
                <button
                  type="submit"
                  className="booking-submit-button"
                  disabled={saving || teacherLoading || !teacher || skillOptions.length === 0}
                >
                  {saving ? "Sending request…" : "Send session request"}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {!teacherId && (
        <div className="booking-no-teacher">
          <span aria-hidden="true">◇</span>
          <p>To request a session, choose a teacher from your skill matches or teacher search.</p>
          <div>
            <Link to="/smart-matches" className="booking-submit-button">Smart Matches</Link>
            <Link to="/skills" className="booking-outline-button">Find Teachers</Link>
          </div>
        </div>
      )}

      <section className="booking-list-section" aria-labelledby="booking-list-title">
        <div className="booking-list-heading">
          <div>
            <p className="booking-eyebrow">YOUR SCHEDULE</p>
            <h2 id="booking-list-title">Your sessions</h2>
          </div>
          <nav className="booking-filters" aria-label="Filter sessions">
            {BOOKING_VIEWS.map((item) => (
              <button
                type="button"
                key={item.value}
                aria-pressed={view === item.value}
                className={view === item.value ? "active" : ""}
                onClick={() => chooseView(item.value)}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        {loading ? (
          <div className="booking-list-state" role="status">Loading your sessions…</div>
        ) : loadError ? (
          <div className="booking-list-state" role="alert">
            <p>{loadError}</p>
            <button type="button" className="booking-outline-button" onClick={refreshBookings}>Try again</button>
          </div>
        ) : bookings.length === 0 ? (
          <div className="booking-list-state">
            <h3>No {BOOKING_VIEWS.find((item) => item.value === view)?.label.toLowerCase()} sessions</h3>
            <p>Session requests and confirmed learning times will appear here.</p>
          </div>
        ) : (
          <div className="booking-card-grid">
            {bookings.map((booking) => (
              <BookingCard
                key={booking._id}
                booking={booking}
                currentUserId={currentUserId}
                busy={busyBookingId === booking._id}
                now={renderTime}
                onStatusChange={changeBookingStatus}
              />
            ))}
          </div>
        )}

        {!loading && pages > 1 && (
          <nav className="booking-pagination" aria-label="Booking pages">
            <button type="button" onClick={() => { setLoading(true); setPage((current) => Math.max(1, current - 1)); }} disabled={page === 1}>
              Previous
            </button>
            <span>Page {page} of {pages}</span>
            <button type="button" onClick={() => { setLoading(true); setPage((current) => Math.min(pages, current + 1)); }} disabled={page === pages}>
              Next
            </button>
          </nav>
        )}
      </section>
    </main>
  );
}

export default Bookings;
