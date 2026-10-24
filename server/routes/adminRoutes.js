const express = require("express");

const { adminLogin } = require("../controllers/adminController");
const protect = require("../middleware/authMiddleware");
const { requireAdmin } = require("../middleware/authMiddleware");
const { getStatistics } = require("../controllers/adminStatsController");

const {
  getAllUsers,
  updateUserRole,
  deleteUser,
} = require("../controllers/adminUserController");

const {
  getAllRequests,
  updateRequestStatus,
} = require("../controllers/adminRequestController");

const router = express.Router();

router.post("/login", adminLogin);

router.use(protect, requireAdmin);

router.get("/statistics", getStatistics);

router.get("/users", getAllUsers);
router.patch("/users/:id/role", updateUserRole);
router.delete("/users/:id", deleteUser);

router.get("/requests", getAllRequests);
router.put("/requests/:id/status", updateRequestStatus);

module.exports = router;