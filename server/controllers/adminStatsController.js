const User = require("../models/User");
const SkillRequest = require("../models/SkillRequest");
const Booking = require("../models/Booking");

const getStatistics = async (req, res) => {
  try {
    const [
      totalUsers,
      totalAdmins,
      totalRequests,
      pendingRequests,
      totalBookings,
      bookingStatuses,
      skillCounts,
      recentUsers,
      recentRequests,
      recentBookings,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: "admin" }),
      SkillRequest.countDocuments(),
      SkillRequest.countDocuments({ status: "pending" }),
      Booking.countDocuments(),
      Booking.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      User.aggregate([
        {
          $project: {
            taught: { $size: { $ifNull: ["$skillsToTeach", []] } },
            wanted: { $size: { $ifNull: ["$skillsToLearn", []] } },
          },
        },
        {
          $group: {
            _id: null,
            totalSkillsOffered: { $sum: "$taught" },
            totalSkillsWanted: { $sum: "$wanted" },
          },
        },
      ]),
      User.find().select("name createdAt").sort({ createdAt: -1 }).limit(5).lean(),
      SkillRequest.find()
        .select("skill status createdAt")
        .populate("sender", "name")
        .populate("receiver", "name")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      Booking.find()
        .select("skill status createdAt")
        .populate("requester", "name")
        .populate("teacher", "name")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

    const recentActivity = [
      ...recentUsers.map((user) => ({
        type: "user_registered",
        description: `${user.name} joined SkillHub`,
        createdAt: user.createdAt,
      })),
      ...recentRequests.map((request) => ({
        type: "skill_request",
        description: `${request.sender?.name || "A member"} requested ${request.skill} from ${request.receiver?.name || "a member"} (${request.status})`,
        createdAt: request.createdAt,
      })),
      ...recentBookings.map((booking) => ({
        type: "booking",
        description: `${booking.requester?.name || "A member"} requested a ${booking.skill} session with ${booking.teacher?.name || "a member"} (${booking.status})`,
        createdAt: booking.createdAt,
      })),
    ]
      .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt))
      .slice(0, 8);

    res.status(200).json({
      totalUsers,
      totalAdmins,
      totalRequests,
      pendingRequests,
      totalSkillsOffered: skillCounts[0]?.totalSkillsOffered || 0,
      totalSkillsWanted: skillCounts[0]?.totalSkillsWanted || 0,
      totalBookings,
      bookingStatuses: Object.fromEntries(
        bookingStatuses.map(({ _id, count }) => [_id, count]),
      ),
      recentActivity,
    });
  } catch (error) {
    console.error("Statistics error:", error);

    res.status(500).json({
      message: "Failed to get statistics",
    });
  }
};

module.exports = {
  getStatistics,
};