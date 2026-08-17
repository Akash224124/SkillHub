const express = require("express");
const { adminLogin } = require("../controllers/adminController");
const { getStatistics } = require("../controllers/adminStatsController");
const router = express.Router();
const {
  getAllUsers,
  deleteUser,
} = require("../controllers/adminUserController");

router.post("/login", adminLogin);
router.get("/statistics", getStatistics);
router.get("/users", getAllUsers);
router.delete("/users/:id", deleteUser);
module.exports = router;