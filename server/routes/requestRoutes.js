const express = require("express");

const protect = require("../middleware/authMiddleware");

const {
  sendRequest,
  getReceivedRequests,
  getSentRequests,
  updateRequestStatus,
} = require("../controllers/requestController");

const router = express.Router();

// Send a skill request
router.post("/", protect, sendRequest);

// Get requests received by logged-in user
router.get("/received", protect, getReceivedRequests);

// Get requests sent by logged-in user
router.get("/sent", protect, getSentRequests);

// Accept, reject, or complete a request
router.put("/:id/status", protect, updateRequestStatus);

module.exports = router;