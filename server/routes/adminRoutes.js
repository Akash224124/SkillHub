const express = require("express");

const { adminLogin } = require("../controllers/adminController");
const { getStatistics } = require("../controllers/adminStatsController");

const {
  getAllUsers,
  deleteUser,
} = require("../controllers/adminUserController");

const {
  getAllRequests,
  updateRequestStatus,
} = require("../controllers/adminRequestController");

const router = express.Router();

router.post("/login", adminLogin);

router.get("/statistics", getStatistics);

router.get("/users", getAllUsers);
router.delete("/users/:id", deleteUser);

router.get("/requests", getAllRequests);
router.put("/requests/:id/status", updateRequestStatus);

module.exports = router;