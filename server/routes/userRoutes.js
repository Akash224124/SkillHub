const express = require("express");

const protect = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");
const {
  getTeachersBySkill,
  updateSkills,
  getMyProfile,
  updateMyProfile,
  getSkillMatches,
  getPublicProfile,
  removeProfilePicture,
} = require("../controllers/userController");

const router = express.Router();

// Find teachers by skill
router.get("/teachers", getTeachersBySkill);
router.get("/teachers/matches", protect, getSkillMatches);
router.get("/:id/profile", protect, getPublicProfile);

// Get logged-in user's latest profile and skills
router.get("/me", protect, getMyProfile);

// Update logged-in user's skills
router.put("/skills", protect, updateSkills);

router.put("/me", protect, updateMyProfile);
router.get("/me", protect, getMyProfile);
// Upload profile picture
router.put(
  "/profile-picture",
  protect,
  upload.single("profilePicture"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          message: "Please select an image.",
        });
      }

      const User = require("../models/User");

      const user = await User.findById(req.user.id);

      if (!user) {
        return res.status(404).json({
          message: "User not found.",
        });
      }

      user.profileImage = `/uploads/${req.file.filename}`;
      await user.save();

      res.json({
        message: "Profile picture updated successfully.",
        user,
      });
    } catch (error) {
      console.error("Profile picture upload error:", error);
      res.status(500).json({
        message: "Failed to upload profile picture.",
      });
    }
  },
);

router.delete("/profile-picture", protect, removeProfilePicture);

module.exports = router;
