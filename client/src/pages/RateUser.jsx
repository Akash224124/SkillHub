import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { useNavigate, useSearchParams } from "react-router-dom";

const API_URL = "http://localhost:5000";

function RateUser() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedUserId = searchParams.get("userId") || "";
  const requestedUserName = searchParams.get("userName") || "";
  const isVideoCallRating = searchParams.get("source") === "video-call";
  const [users, setUsers] = useState([]);
  const [ratedUser, setRatedUser] = useState(requestedUserId);
  const [rating, setRating] = useState("5");
  const [review, setReview] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const redirectTimer = useRef(null);

  useEffect(
    () => () => {
      if (redirectTimer.current) {
        window.clearTimeout(redirectTimer.current);
      }
    },
    [],
  );

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const token = localStorage.getItem("token");

        const response = await axios.get(
          `${API_URL}/api/requests/connections`,
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );

        setUsers(response.data);
        setRatedUser(requestedUserId);
      } catch (error) {
        console.error("Loading users failed:", error);
        setMessage("Could not load connected users.");
      }
    };

    fetchUsers();
  }, [requestedUserId]);

  const submitRating = async (e) => {
    e.preventDefault();

    if (!ratedUser) {
      setMessage("Please select a person to rate.");
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      const token = localStorage.getItem("token");

      await axios.post(
        `${API_URL}/api/ratings`,
        {
          ratedUser,
          rating: Number(rating),
          review: review.trim(),
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      setSubmitted(true);
      setMessage("Rating submitted successfully! Taking you to chat...");
      setRating("5");
      setReview("");
      redirectTimer.current = window.setTimeout(() => {
        navigate("/chat");
      }, 1500);
    } catch (error) {
      console.error("Submitting rating failed:", error);
      setMessage(
        error.response?.data?.message ||
          "Could not submit rating. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const selectedConnection = users.find(
    (connection) => String(connection.user?._id) === ratedUser,
  );
  const selectedUserName =
    selectedConnection?.user?.name || requestedUserName;

  return (
    <main className="page-container rating-page">
      <div className="page-heading">
        <p className="eyebrow">
          {isVideoCallRating ? "VIDEO SESSION FEEDBACK" : "COMMUNITY FEEDBACK"}
        </p>
        <h1>
          {isVideoCallRating
            ? "How was your session?"
            : "Recognize a great connection"}
        </h1>
        <p>
          {isVideoCallRating
            ? "Rate your video-call session and share feedback with your learning partner."
            : "Share thoughtful feedback with someone you’ve learned with."}
        </p>
      </div>

      <form className="rating-form" onSubmit={submitRating}>
        {requestedUserId ? (
          <>
            <span className="rating-label">Rating for</span>
            <p className="rating-recipient">
              {selectedUserName || "Selected connection"}
            </p>
            <input type="hidden" name="ratedUser" value={ratedUser} />
          </>
        ) : (
          <>
            <label htmlFor="ratedUser">Choose a person</label>
            <select
              id="ratedUser"
              value={ratedUser}
              onChange={(e) => setRatedUser(e.target.value)}
              required
            >
              <option value="">Select a connected user</option>
              {users.map((connection) => (
                <option key={connection.requestId} value={connection.user._id}>
                  {connection.user.name}
                  {connection.skill ? ` — ${connection.skill}` : ""}
                </option>
              ))}
            </select>
          </>
        )}

        {!requestedUserId && users.length === 0 && (
          <p>You need an accepted connection before rating someone.</p>
        )}

        <span className="rating-label" id="rating-label">Your rating</span>
        <div className="rating-stars" role="group" aria-labelledby="rating-label">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              className={Number(rating) >= star ? "selected" : ""}
              onClick={() => setRating(String(star))}
              aria-label={`${star} ${star === 1 ? "star" : "stars"}`}
              aria-pressed={Number(rating) === star}
            >
              ★
            </button>
          ))}
          <span>{rating} / 5</span>
        </div>

        <label htmlFor="review">Review (optional)</label>
        <textarea
          id="review"
          value={review}
          onChange={(e) => setReview(e.target.value)}
          placeholder="Write your feedback"
          rows={4}
        />

        <button
          type="submit"
          disabled={loading || submitted || (!requestedUserId && users.length === 0)}
        >
          {loading ? "Submitting..." : "Submit Review"}
        </button>
      </form>

      {message && (
        <p
          className={`rating-message${submitted ? " rating-message-success" : ""}`}
          role="status"
        >
          {message}
        </p>
      )}
    </main>
  );
}

export default RateUser;
