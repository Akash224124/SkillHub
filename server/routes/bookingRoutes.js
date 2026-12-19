const express = require("express");
const protect = require("../middleware/authMiddleware");
const {
  createBooking,
  listBookings,
  getBooking,
  updateBookingStatus,
  recordCallAttendance,
} = require("../controllers/bookingController");

const router = express.Router();

router.use(protect);
router.get("/", listBookings);
router.post("/", createBooking);
router.get("/:id", getBooking);
router.patch("/:id/status", updateBookingStatus);
router.post("/attendance", recordCallAttendance);

module.exports = router;
