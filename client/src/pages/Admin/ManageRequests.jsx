import { useEffect, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";

function ManageRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchRequests = async () => {
    try {
      const response = await axios.get(
        "http://localhost:5000/api/admin/requests",
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("adminToken")}`,
          },
        },
      );

      setRequests(response.data);
    } catch (error) {
      console.error("Failed to load requests:", error);
      setError(error.response?.data?.message || "Could not load requests.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const loadRequests = async () => {
      await Promise.resolve();
      fetchRequests();
    };
    loadRequests();
  }, []);

  const updateStatus = async (id, status) => {
    try {
      setError("");
      const response = await axios.put(
        `http://localhost:5000/api/admin/requests/${id}/status`,
        { status },
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("adminToken")}`,
          },
        },
      );

      setRequests((previousRequests) =>
        previousRequests.map((request) =>
          request._id === id ? response.data : request
        )
      );
    } catch (error) {
      console.error("Failed to update request:", error);
      setError(error.response?.data?.message || "Failed to update request.");
    }
  };

  return (
    <div className="admin-page admin-requests-page">
      <div className="admin-container">
        <Link className="admin-subpage-back" to="/admin/dashboard" aria-label="Back to admin dashboard">
          <span aria-hidden="true">←</span>
          <span>Back to admin dashboard</span>
        </Link>
        <div className="admin-title">
          <h1>Manage Requests</h1>
          <p>View and manage SkillHub skill exchange requests.</p>
        </div>

        {loading ? (
          <div className="admin-card">
            <p>Loading requests...</p>
          </div>
        ) : error ? (
          <div className="admin-card" role="alert">
            <p>{error}</p>
            <button className="admin-button" onClick={fetchRequests}>
              Try again
            </button>
          </div>
        ) : requests.length === 0 ? (
          <div className="admin-card">
            <h3>📩 No Requests Found</h3>
            <p>There are currently no skill exchange requests.</p>
          </div>
        ) : (
          <div className="admin-requests-list">
            {requests.map((request) => (
              <div
                className="admin-request-card"
                key={request._id}
              >
                <div className="admin-request-info">
                  <h3>{request.skill}</h3>

                  <p>
                    <strong>From:</strong>{" "}
                    {request.sender?.name || "Unknown"}
                  </p>

                  <p>
                    <strong>To:</strong>{" "}
                    {request.receiver?.name || "Unknown"}
                  </p>

                  <p>
                    <strong>Message:</strong>{" "}
                    {request.message || "No message"}
                  </p>

                  <p>
                    <strong>Status:</strong>{" "}
                    {request.status}
                  </p>
                </div>

                <div className="admin-request-actions">
                  <button
                    className="admin-button"
                    onClick={() =>
                      updateStatus(request._id, "accepted")
                    }
                  >
                    Accept
                  </button>

                  <button
                    className="admin-delete-button"
                    onClick={() =>
                      updateStatus(request._id, "rejected")
                    }
                  >
                    Reject
                  </button>

                  <button
                    className="admin-button"
                    onClick={() =>
                      updateStatus(request._id, "completed")
                    }
                  >
                    Complete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  );
}

export default ManageRequests;