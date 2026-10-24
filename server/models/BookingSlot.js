const mongoose = require("mongoose");

const bookingSlotSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    slotStart: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true },
);

bookingSlotSchema.index({ user: 1, slotStart: 1 }, { unique: true });
bookingSlotSchema.index({ booking: 1 });

module.exports = mongoose.model("BookingSlot", bookingSlotSchema);
