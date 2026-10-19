const express = require("express");

const protect = require("../middleware/authMiddleware");

const {
  getTeachersBySkill,
  updateSkills,
  getMyProfile,
  updateMyProfile,
} = require("../controllers/userController");
const { route } = require("./ratingRoutes");

const router = express.Router();

// Find teachers by skill
router.get("/teachers", getTeachersBySkill);

// Get logged-in user's latest profile and skills
router.get("/me", protect, getMyProfile);

// Update logged-in user's skills
router.put("/skills", protect, updateSkills);

router.put("/me", protect, updateMyProfile);
router.get("/me", protect, getMyProfile);

module.exports = router;
