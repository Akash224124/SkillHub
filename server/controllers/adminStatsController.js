const User = require("../models/User");
const SkillRequest = require("../models/SkillRequest");

const getStatistics = async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalRequests = await SkillRequest.countDocuments();

    res.status(200).json({
      totalUsers,
      totalRequests,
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