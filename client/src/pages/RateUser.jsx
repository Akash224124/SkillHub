import { useEffect, useState } from "react";
import axios from "axios";

const API_URL = "http://10.116.157.62:5000";

function RateUser() {
  const [users, setUsers] = useState([]);
  const [ratedUser, setRatedUser] = useState("");
  const [rating, setRating] = useState("5");
  const [review, setReview] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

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
      } catch (error) {
        console.error("Loading users failed:", error);
        setMessage("Could not load connected users.");
      }
    };

    fetchUsers();
  }, []);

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

      setMessage("Rating submitted successfully!");
      setRatedUser("");
      setRating("5");
      setReview("");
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

  return (
    <div className="page-container">
      <div className="page-heading">
        <p className="eyebrow">Rate a User</p>
        
        
      </div>

      <form onSubmit={submitRating}>
        <label htmlFor="ratedUser">Choose a person</label>
        <select
          id="ratedUser"
          value={ratedUser}
          onChange={(e) => setRatedUser(e.target.value)}
          required
        >
          <option value="">Select a connected user</option>
          {users.map((connection) => (
            <option key={connection.user._id} value={connection.user._id}>
              {connection.user.name}
              {connection.skill ? ` — ${connection.skill}` : ""}
            </option>
          ))}
        </select>

        {users.length === 0 && (
          <p>You need an accepted connection before rating someone.</p>
        )}

        <label htmlFor="rating">Rating</label>
        <select
          id="rating"
          value={rating}
          onChange={(e) => setRating(e.target.value)}
        >
          <option value="5">5 - Excellent</option>
          <option value="4">4 - Very good</option>
          <option value="3">3 - Good</option>
          <option value="2">2 - Fair</option>
          <option value="1">1 - Poor</option>
        </select>

        <label htmlFor="review">Review (optional)</label>
        <textarea
          id="review"
          value={review}
          onChange={(e) => setReview(e.target.value)}
          placeholder="Write your feedback"
          rows={4}
        />

        <button type="submit" disabled={loading || users.length === 0}>
          {loading ? "Submitting..." : "Submit Rating"}
        </button>
      </form>

      {message && <p role="status">{message}</p>}
    </div>
  );
}

export default RateUser;
