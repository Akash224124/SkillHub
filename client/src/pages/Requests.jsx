import { useEffect, useState } from "react";
import axios from "axios";

function Requests() {
  const [receivedRequests, setReceivedRequests] = useState([]);
  const [sentRequests, setSentRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState("");
  const [loadError, setLoadError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  const token = localStorage.getItem("token");

  const headers = {
    Authorization: `Bearer ${token}`,
  };

  const fetchRequests = async () => {
    try {
      setLoading(true);
      setLoadError("");

      const [received, sent] = await Promise.all([
        axios.get("http://localhost:5000/api/requests/received", { headers }),

        axios.get("http://localhost:5000/api/requests/sent", { headers }),
      ]);

      setReceivedRequests(received.data);
      setSentRequests(sent.data);
    } catch (error) {
      console.error("Failed to load requests:", error);
      setLoadError(
        error.response?.data?.message || "Could not load your requests. Please try again.",
      );

      if (error.response?.status === 401) {
        alert("Your session has expired. Please login again.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const updateStatus = async (id, status) => {
    try {
      setUpdatingId(id);
      setStatusMessage("");

      const response = await axios.put(
        `http://localhost:5000/api/requests/${id}/status`,
        { status },
        { headers },
      );

      console.log("Request updated:", response.data);

      await fetchRequests();
      setStatusMessage(`Request ${status} successfully.`);
    } catch (error) {
      console.error("Failed to update request:", error);

      alert(error.response?.data?.message || "Failed to update request.");
    } finally {
      setUpdatingId("");
    }
  };

  if (loading) {
    return (
      <div className="page-container">
        <div className="loading-box">
          <div className="loading-icon">⏳</div>
          <h3>Loading requests...</h3>
          <p>Please wait while we load your requests.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      {/* =========================
          PAGE HEADER
      ========================= */}

      <div className="page-heading">
        <div>
          <p className="eyebrow">SKILL EXCHANGE</p>

          <h1>Skill Requests</h1>

          <p>Manage your learning and teaching requests.</p>
        </div>

        {statusMessage && <div className="request-success-message" role="status">{statusMessage}</div>}
        {loadError && <div className="request-load-error" role="alert">{loadError}</div>}

        <button
          className="refresh-button"
          onClick={fetchRequests}
          type="button"
        >
          ↻ Refresh
        </button>
      </div>

      {/* =========================
          RECEIVED REQUESTS
      ========================= */}

      <section className="request-section">
        <div className="section-title">
          <div>
            <h2>Received Requests</h2>

            <p>People who want to learn from you.</p>
          </div>

          <span className="count-badge">{receivedRequests.length}</span>
        </div>

        {receivedRequests.length === 0 ? (
          <div className="empty-card">
            <div className="empty-icon">📥</div>

            <h3>No received requests</h3>

            <p>
              When someone sends you a skill exchange request, it will appear
              here.
            </p>
          </div>
        ) : (
          <div className="request-grid">
            {receivedRequests.map((request) => (
              <div className="request-card" key={request._id}>
                <div className="request-card-top">
                  <div className="skill-icon">🎯</div>

                  <span className={`status ${request.status}`}>
                    {request.status}
                  </span>
                </div>

                <h3>{request.skill}</h3>

                <p className="request-person">
                  From <strong>{request.sender?.name || "Unknown User"}</strong>
                </p>

                <p className="request-email">
                  {request.sender?.email || "No email"}
                </p>

                <div className="message-box">
                  {request.message || "No message provided."}
                </div>

                {/* Pending */}

                {request.status === "pending" && (
                  <div className="request-actions">
                    <button
                      className="accept-button"
                      disabled={updatingId === request._id}
                      onClick={() => updateStatus(request._id, "accepted")}
                    >
                      {updatingId === request._id ? "Updating..." : "✓ Accept"}
                    </button>

                    <button
                      className="reject-button"
                      disabled={updatingId === request._id}
                      onClick={() => updateStatus(request._id, "rejected")}
                    >
                      {updatingId === request._id ? "Updating..." : "✕ Reject"}
                    </button>
                  </div>
                )}

                {/* Accepted */}

                {request.status === "accepted" && (
                  <button
                    className="complete-button"
                    disabled={updatingId === request._id}
                    onClick={() => updateStatus(request._id, "completed")}
                  >
                    {updatingId === request._id
                      ? "Completing..."
                      : "✓ Mark Completed"}
                  </button>
                )}

                {/* Completed */}

                {request.status === "completed" && (
                  <div className="request-completed">
                    ✓ Skill exchange completed
                  </div>
                )}

                {/* Rejected */}

                {request.status === "rejected" && (
                  <div className="request-rejected">Request rejected</div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* =========================
          SENT REQUESTS
      ========================= */}

      <section className="request-section">
        <div className="section-title">
          <div>
            <h2>Sent Requests</h2>

            <p>Requests you have sent to other users.</p>
          </div>

          <span className="count-badge">{sentRequests.length}</span>
        </div>

        {sentRequests.length === 0 ? (
          <div className="empty-card">
            <div className="empty-icon">📤</div>

            <h3>No sent requests</h3>

            <p>Find a skill you want to learn and send your first request.</p>
          </div>
        ) : (
          <div className="request-grid">
            {sentRequests.map((request) => (
              <div className="request-card" key={request._id}>
                <div className="request-card-top">
                  <div className="skill-icon">🎓</div>

                  <span className={`status ${request.status}`}>
                    {request.status}
                  </span>
                </div>

                <h3>{request.skill}</h3>

                <p className="request-person">
                  To <strong>{request.receiver?.name || "Unknown User"}</strong>
                </p>

                <p className="request-email">
                  {request.receiver?.email || "No email"}
                </p>

                <div className="message-box">
                  {request.message || "No message provided."}
                </div>

                {request.status === "pending" && (
                  <div className="request-status-info">
                    ⏳ Waiting for response
                  </div>
                )}

                {request.status === "accepted" && (
                  <div className="request-status-info accepted-info">
                    ✓ Request accepted
                  </div>
                )}

                {request.status === "completed" && (
                  <div className="request-completed">
                    ✓ Skill exchange completed
                  </div>
                )}

                {request.status === "rejected" && (
                  <div className="request-rejected">Request rejected</div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default Requests;
