const User = require("../models/User");

const getTeachersBySkill = async (req, res) => {
  try {
    const { skill } = req.query;

    console.log("Teacher search request:", skill);

    if (!skill) {
      return res.status(400).json({
        message: "Skill is required",
      });
    }

    const teachers = await User.find({
      skillsToTeach: {
        $regex: new RegExp(`^${skill}$`, "i"),
      },
    }).select("_id name email profileImage bio skillsToTeach");

    console.log("Teachers found:", teachers.length);

    res.json(teachers);
  } catch (error) {
    console.error("Get teachers error:", error);

    res.status(500).json({
      message: "Failed to get teachers",
    });
  }
};

module.exports = {
  getTeachersBySkill,
};