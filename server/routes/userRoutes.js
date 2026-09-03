const express = require("express");
const router = express.Router();

const { getTeachersBySkill } = require("../controllers/userController");

router.get("/teachers", getTeachersBySkill);

module.exports = router;