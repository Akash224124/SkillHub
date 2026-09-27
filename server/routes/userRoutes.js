const express = require("express");

const protect = require("../middleware/authMiddleware");

const {
  getTeachersBySkill,
  updateSkills,
} = require("../controllers/userController");

const router = express.Router();

// Find teachers by skill
router.get("/teachers", getTeachersBySkill);

// Update logged-in user's skills
router.put("/skills", protect, updateSkills);

module.exports = router;