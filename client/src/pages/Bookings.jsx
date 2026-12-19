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

function localDateValue(date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60 * 1000);
  return local.toISOString().slice(0, 10);
}

function minimumStartTime(date) {
  const now = new Date();
  const selectedDate = new Date(`${date}T00:00:00`);
  if (
    !date ||
    selectedDate.getFullYear() !== now.getFullYear() ||
    selectedDate.getMonth() !== now.getMonth() ||
    selectedDate.getDate() !== now.getDate()
  ) {
    return undefined;
  }
  const earliestStart = new Date(
    Math.ceil((now.getTime() + 60 * 1000) / 60_000) * 60_000,
  );
  return `${String(earliestStart.getHours()).padStart(2, "0")}:${String(earliestStart.getMinutes()).padStart(2, "0")}`;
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
  const otherParticipant = isRequester
    ? booking.invitee || booking.teacher
    : booking.requester;
  const otherIsTeacher =
    String(booking.teacher?._id || booking.teacher) ===
    String(otherParticipant?._id || otherParticipant);

  return (
    <article className="booking-card">
      <div className="booking-card-heading">
        <div>
          <p className="booking-card-eyebrow">
            {otherIsTeacher ? "TEACHER" : "STUDENT"}
          </p>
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
            <button
              type="button"
              onClick={() => onStatusChange(booking, "confirmed")}
              disabled={busy}
            >
              {busy ? "Updating…" : "Accept"}
            </button>
            <button
              type="button"
              className="booking-secondary-action"
              onClick={() => onStatusChange(booking, "declined")}
              disabled={busy}
            >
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
      </div>
    </article>
  );
}

function Bookings() {
  const [searchParams, setSearchParams] = useSearchParams();

  const requestedParticipant =
    searchParams.get("participant") || searchParams.get("teacher") || "";
  const requestedSkill = searchParams.get("skill") || "";
  const requestedRequestId = searchParams.get("requestId") || "";
  const [connections, setConnections] = useState([]);
  const [connectionsLoading, setConnectionsLoading] = useState(true);
  const [connectionsError, setConnectionsError] = useState("");
  const [participantId, setParticipantId] = useState(requestedParticipant);
  const [selectedRequestId, setSelectedRequestId] =
    useState(requestedRequestId);
  const [selectedSkill, setSelectedSkill] = useState(requestedSkill);
  const [view, setView] = useState("upcoming");
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyBookingId, setBusyBookingId] = useState("");
  const [sessionDate, setSessionDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("60");
  const [message, setMessage] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);

  const currentUser = useMemo(
    () => JSON.parse(localStorage.getItem("user") || "{}"),
    [],
  );
  const currentUserId = currentUser._id || currentUser.id;
  const minimumDate = localDateValue(new Date());
  const participantConnections = connections.filter(
    (connection) =>
      String(connection.user?._id || connection.user) === String(participantId),
  );
  const participantOptions = connections.reduce((options, connection) => {
    const user = connection.user;
    const id = user?._id || user;
    if (id && !options.some((option) => String(option.id) === String(id))) {
      options.push({ id, name: user?.name || "SkillHub member" });
    }
    return options;
  }, []);
  const skillOptions = [...new Map(
    participantConnections
      .filter((connection) => typeof connection.skill === "string")
      .map((connection) => [connection.skill.trim().toLocaleLowerCase(), connection.skill.trim()]),
  ).values()];
  const selectedConnection =
    participantConnections.find(
      (connection) =>
        String(connection.requestId) === String(selectedRequestId) &&
        connection.skill.trim().toLocaleLowerCase() ===
          selectedSkill.trim().toLocaleLowerCase(),
    ) ||
    participantConnections.find(
      (connection) =>
        connection.skill.trim().toLocaleLowerCase() ===
        selectedSkill.trim().toLocaleLowerCase(),
    );

  useEffect(() => {
    const controller = new AbortController();
    const loadConnections = async () => {
      try {
        const token = localStorage.getItem("token");
        const response = await axios.get(`${API_URL}/api/requests/connections`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        const acceptedConnections = Array.isArray(response.data)
          ? response.data.filter(
              (connection) => connection.user && connection.requestId && connection.skill,
            )
          : [];
        setConnections(acceptedConnections);
        if (requestedParticipant) {
          setParticipantId(requestedParticipant);
        }
      } catch (error) {
        if (error.code === "ERR_CANCELED") return;
        setConnectionsError(
          error.response?.data?.message || "Could not load accepted connections.",
        );
      } finally {
        if (!controller.signal.aborted) setConnectionsLoading(false);
      }
    };
    loadConnections();
    return () => controller.abort();
  }, [requestedParticipant]);

  const fetchBookings = useCallback(
    async (signal) => {
      const token = localStorage.getItem("token");
      const response = await axios.get(`${API_URL}/api/bookings`, {
        params: { view, page, limit: 12 },
        headers: { Authorization: `Bearer ${token}` },
        signal,
      });
      return response.data;
    },
    [page, view],
  );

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
        setLoadError(
          error.response?.data?.message || "Could not load your sessions.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [fetchBookings]);

  const refreshBookings = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const data = await fetchBookings();
      setBookings(data.bookings);
      setPages(data.pagination.pages);
    } catch (error) {
      console.error("Bookings load failed:", error);
      setLoadError(
        error.response?.data?.message || "Could not load your sessions.",
      );
    } finally {
      setLoading(false);
    }
  };

  const submitBooking = async (event) => {
    event.preventDefault();
    if (!selectedConnection || !selectedSkill || !sessionDate || !startTime || saving) {
      return;
    }
    const startsAt = new Date(`${sessionDate}T${startTime}:00`);
    const [year, month, day] = sessionDate.split("-").map(Number);
    const [hour, minute] = startTime.split(":").map(Number);
    if (
      Number.isNaN(startsAt.getTime()) ||
      startsAt.getFullYear() !== year ||
      startsAt.getMonth() + 1 !== month ||
      startsAt.getDate() !== day ||
      startsAt.getHours() !== hour ||
      startsAt.getMinutes() !== minute ||
      startsAt.getTime() < Date.now() + 60 * 1000
    ) {
      setActionError("Choose a valid start time at least one minute in the future.");
      return;
    }
    const requestedDuration = Number(durationMinutes);
    if (
      !Number.isInteger(requestedDuration) ||
      requestedDuration < 30 ||
      requestedDuration > 180 ||
      requestedDuration % 15 !== 0
    ) {
      setActionError("Enter a duration from 30 to 180 minutes in 15-minute increments.");
      return;
    }
    setSaving(true);
    setActionError("");
    setSuccess("");
    try {
      const token = localStorage.getItem("token");
      const response = await axios.post(
        `${API_URL}/api/bookings`,
        {
          participantId: String(selectedConnection.user?._id || selectedConnection.user),
          skill: selectedSkill,
          requestId: selectedConnection.requestId,
          startAt: startsAt.toISOString(),
          durationMinutes: requestedDuration,
          message: message.trim(),
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      setSuccess(
        response.data.warning
          ? `${response.data.message} ${response.data.warning}`
          : response.data.message,
      );
      setSessionDate("");
      setStartTime("");
      setMessage("");
      setParticipantId("");
      setSelectedRequestId("");
      setSelectedSkill("");
      setSearchParams({}, { replace: true });
      setView("pending");
      setPage(1);
    } catch (error) {
      console.error("Booking request failed:", error);
      setActionError(
        error.response?.data?.message || "Could not send the session request.",
      );
    } finally {
      setSaving(false);
    }
  };

  const changeBookingStatus = async (booking, status) => {
    const isRequester =
      String(booking.requester?._id || booking.requester) ===
      String(currentUserId);
    const otherParticipant = isRequester
      ? booking.invitee || booking.teacher
      : booking.requester;
    if (
      status === "cancelled" &&
      !window.confirm(
        `Cancel the ${booking.skill} session with ${otherParticipant?.name || "this member"}?`,
      )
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
      setSuccess(
        response.data.warning
          ? `${response.data.message} ${response.data.warning}`
          : response.data.message,
      );
      await refreshBookings();
    } catch (error) {
      console.error("Booking status update failed:", error);
      setActionError(
        error.response?.data?.message ||
          "Could not update this session. Refresh and try again.",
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
          <p>
            Request a time, confirm it together, and keep your learning sessions
            organized.
          </p>
        </div>
        <Link to="/smart-matches" className="booking-browse-link">
          Find a learning partner →
        </Link>
      </header>

      {success && (
        <p className="booking-alert booking-alert-success" role="status">
          {success}
        </p>
      )}
      {actionError && (
        <p className="booking-alert booking-alert-error" role="alert">
          {actionError}
        </p>
      )}

      <section
        className="booking-form-panel"
        aria-labelledby="booking-form-title"
      >
        <div className="booking-form-heading">
          <div>
            <p className="booking-eyebrow">PLAN A SESSION</p>
            <h2 id="booking-form-title">Schedule a session</h2>
            <p>Choose an accepted connection and propose a time to meet.</p>
          </div>
        </div>

        {connectionsLoading ? (
          <div className="booking-list-state" role="status">
            Loading accepted connections…
          </div>
        ) : connectionsError ? (
          <p className="booking-inline-error" role="alert">{connectionsError}</p>
        ) : connections.length === 0 ? (
          <div className="booking-no-teacher">
            <p>Accept a skill request before you can send a session request.</p>
            <Link to="/requests" className="booking-outline-button">View requests</Link>
          </div>
        ) : (
          <form className="booking-request-form" onSubmit={submitBooking}>
            <label>
              Teacher or student
              <select
                value={participantId}
                onChange={(event) => {
                  const nextId = event.target.value;
                  const nextConnection = connections.find(
                    (connection) =>
                      String(connection.user?._id || connection.user) === String(nextId),
                  );
                  setParticipantId(nextId);
                  setSelectedSkill(nextConnection?.skill || "");
                  setSelectedRequestId(nextConnection?.requestId || "");
                }}
                required
              >
                <option value="" disabled>Select a participant</option>
                {participantOptions.map((participant) => (
                  <option key={participant.id} value={participant.id}>
                    {participant.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Skill
              <select
                value={selectedSkill}
                onChange={(event) => {
                  const nextSkill = event.target.value;
                  const nextConnection = participantConnections.find(
                    (connection) => connection.skill.trim() === nextSkill,
                  );
                  setSelectedSkill(nextSkill);
                  setSelectedRequestId(nextConnection?.requestId || "");
                }}
                required
                disabled={!participantId || skillOptions.length === 0}
              >
                <option value="" disabled>Select an accepted skill</option>
                {skillOptions.map((skill) => (
                  <option key={skill} value={skill}>{skill}</option>
                ))}
              </select>
              {selectedConnection && (
                <small>
                  {String(selectedConnection.teacherId) === String(participantId)
                    ? "This participant teaches this skill."
                    : "This participant is learning this skill."}
                </small>
              )}
            </label>
            <label>
              Date
              <input
                type="date"
                value={sessionDate}
                onChange={(event) => setSessionDate(event.target.value)}
                min={minimumDate}
                required
              />
            </label>
            <label>
              Start time
              <input
                type="time"
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
                min={sessionDate === minimumDate ? minimumStartTime(sessionDate) : undefined}
                step="60"
                required
              />
              <small>Shown in your device’s local timezone. Choose a time at least one minute ahead.</small>
            </label>
            <label>
              Duration (minutes)
              <input
                type="number"
                min="30"
                max="180"
                step="15"
                value={durationMinutes}
                onChange={(event) => setDurationMinutes(event.target.value)}
                required
              />
              <small>Enter 30 to 180 minutes in 15-minute increments.</small>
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
              The other participant must confirm the request before the time is reserved.
              Overlapping confirmed sessions cannot be accepted.
            </p>
            {actionError && <p className="booking-inline-error" role="alert">{actionError}</p>}
            <div className="booking-form-actions">
              <button
                type="submit"
                className="booking-submit-button"
                disabled={saving || !selectedConnection || !selectedSkill}
              >
                {saving ? "Sending request…" : "Send session request"}
              </button>
            </div>
          </form>
        )}
      </section>

      <section
        className="booking-list-section"
        aria-labelledby="booking-list-title"
      >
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
          <div className="booking-list-state" role="status">
            Loading your sessions…
          </div>
        ) : loadError ? (
          <div className="booking-list-state" role="alert">
            <p>{loadError}</p>
            <button
              type="button"
              className="booking-outline-button"
              onClick={refreshBookings}
            >
              Try again
            </button>
          </div>
        ) : bookings.length === 0 ? (
          <div className="booking-list-state">
            <h3>
              No{" "}
              {BOOKING_VIEWS.find(
                (item) => item.value === view,
              )?.label.toLowerCase()}{" "}
              sessions
            </h3>
            <p>
              Session requests and confirmed learning times will appear here.
            </p>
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
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setPage((current) => Math.max(1, current - 1));
              }}
              disabled={page === 1}
            >
              Previous
            </button>
            <span>
              Page {page} of {pages}
            </span>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setPage((current) => Math.min(pages, current + 1));
              }}
              disabled={page === pages}
            >
              Next
            </button>
          </nav>
        )}
      </section>
    </main>
  );
}

export default Bookings;
