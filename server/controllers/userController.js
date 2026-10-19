const User = require("../models/User");

// Get teachers by skill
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

// Update logged-in user's skills
const updateSkills = async (req, res) => {
  try {
    const { skillsToTeach, skillsToLearn } = req.body;

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    user.skillsToTeach = Array.isArray(skillsToTeach)
      ? skillsToTeach
      : [];

    user.skillsToLearn = Array.isArray(skillsToLearn)
      ? skillsToLearn
      : [];

    await user.save();

    res.status(200).json({
      message: "Skills updated successfully",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        profileImage: user.profileImage,
        bio: user.bio,
        skillsToTeach: user.skillsToTeach,
        skillsToLearn: user.skillsToLearn,
      },
    });
  } catch (error) {
    console.error("Update skills error:", error);

    res.status(500).json({
      message: "Failed to update skills",
    });
  }
};

// Get logged-in user's latest profile
const getMyProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select(
      "_id name email profileImage bio skillsToTeach skillsToLearn"
    );
    

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    res.json({ user });
  } catch (error) {
    console.error("Get my profile error:", error);

    res.status(500).json({
      message: "Failed to get profile",
    });
  }
};

const updateMyProfile = async (req, res) => {
  try {
    const { name, bio } = req.body;

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    if (typeof name === "string" && name.trim()) {
      user.name = name.trim();
    }

    if (typeof bio === "string") {
      user.bio = bio.trim();
    }

    await user.save();

    res.json({
      message: "Profile updated successfully",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        profileImage: user.profileImage,
        bio: user.bio,
        skillsToTeach: user.skillsToTeach,
        skillsToLearn: user.skillsToLearn,
      },
    });
  } catch (error) {
    console.error("Update profile error:", error);
    res.status(500).json({
      message: "Failed to update profile",
    });
  }
};


module.exports = {
  getTeachersBySkill,
  updateSkills,
  getMyProfile,
  updateMyProfile,
};