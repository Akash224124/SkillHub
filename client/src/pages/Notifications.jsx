import { useEffect, useState } from "react";
import axios from "axios";

function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchNotifications = async () => {
    try {
      const token = localStorage.getItem("token");

      const response = await axios.get(
        "http://10.116.157.62:5000/api/notifications",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setNotifications(response.data);
    } catch (error) {
      console.error("Failed to load notifications:", error);

      setError(
        error.response?.data?.message ||
          "Failed to load notifications"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const markAsRead = async (id) => {
    try {
      const token = localStorage.getItem("token");

      const response = await axios.put(
        `http://10.116.157.62:5000/api/notifications/${id}/read`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setNotifications((previous) =>
        previous.map((notification) =>
          notification._id === id
            ? response.data
            : notification
        )
      );
    } catch (error) {
      console.error(
        "Failed to mark notification as read:",
        error
      );
    }
  };

  const unreadCount = notifications.filter(
    (notification) => !notification.isRead
  ).length;

  const formatDate = (date) => {
    if (!date) return "";

    return new Date(date).toLocaleString([], {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  if (loading) {
    return (
      <div className="page-container">
        <div className="loading-box">
          Loading notifications...
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="page-heading notification-heading">
        <div>
          <p className="eyebrow">ACTIVITY CENTER</p>

          <h1>Notifications</h1>

          <p>
            Stay updated with your SkillHub activity.
          </p>
        </div>

        {unreadCount > 0 && (
          <div className="unread-summary">
            🔔 {unreadCount} unread
          </div>
        )}
      </div>

      {error && (
        <div className="notification-error">
          {error}
        </div>
      )}

      {notifications.length === 0 ? (
        <div className="empty-card notification-empty">
          <div className="empty-icon">🔔</div>

          <h3>No notifications yet</h3>

          <p>
            When you receive messages, skill requests, or
            other updates, they will appear here.
          </p>
        </div>
      ) : (
        <div className="notification-list">
          {notifications.map((notification) => (
            <div
              key={notification._id}
              className={`notification-card ${
                !notification.isRead ? "unread" : ""
              }`}
              onClick={() => {
                if (!notification.isRead) {
                  markAsRead(notification._id);
                }
              }}
              style={{ cursor: "pointer" }}
            >
              <div className="notification-icon">
                {notification.type === "chat"
                  ? "💬"
                  : notification.type === "request"
                  ? "🤝"
                  : "🔔"}
              </div>

              <div className="notification-content">
                <div className="notification-top">
                  <h3>{notification.message}</h3>

                  {!notification.isRead && (
                    <span className="new-badge">
                      New
                    </span>
                  )}
                </div>

                <p className="notification-date">
                  {formatDate(notification.createdAt)}
                </p>

                {notification.isRead ? (
                  <span className="read-label">
                    ✓ Read
                  </span>
                ) : (
                  <span className="read-label">
                    Click to mark as read
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Notifications;