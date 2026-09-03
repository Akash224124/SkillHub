const Notification = require("../models/Notification");

const getNotifications = async (req, res) => {
  try {
    console.log("========== NOTIFICATION DEBUG ==========");
    console.log("Logged-in user ID:", req.user._id.toString());
    console.log("Database:", Notification.db.name);
    console.log("Collection:", Notification.collection.name);

    const totalNotifications = await Notification.countDocuments();

    console.log("Total notifications in server DB:", totalNotifications);

    const allNotifications = await Notification.find({});

    console.log("All notifications:", allNotifications);

    const notifications = await Notification.find({
      user: req.user._id,
    }).sort({ createdAt: -1 });

    console.log("Notifications for this user:", notifications.length);
    console.log("========================================");

    res.status(200).json(notifications);
  } catch (error) {
    console.error("Get notifications error:", error);

    res.status(500).json({
      message: "Failed to get notifications",
    });
  }
};

const markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user._id,
      },
      {
        isRead: true,
      },
      {
        new: true,
      }
    );

    if (!notification) {
      return res.status(404).json({
        message: "Notification not found",
      });
    }

    res.status(200).json(notification);
  } catch (error) {
    console.error("Mark notification error:", error);

    res.status(500).json({
      message: "Failed to mark notification",
    });
  }
};

module.exports = {
  getNotifications,
  markAsRead,
};