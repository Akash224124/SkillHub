const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    skill: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    startAt: {
      type: Date,
      required: true,
      index: true,
    },
    endAt: {
      type: Date,
      required: true,
    },
    durationMinutes: {
      type: Number,
      required: true,
      min: 15,
      max: 180,
    },
    message: {
      type: String,
      trim: true,
      default: "",
      maxlength: 1000,
    },
    status: {
      type: String,
      enum: ["pending", "confirmed", "declined", "cancelled", "completed"],
      default: "pending",
      index: true,
    },
    acceptanceLockUntil: {
      type: Date,
      default: null,
    },
    completedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    activeRequestKey: {
      type: String,
      unique: true,
      sparse: true,
    },
  },
  { timestamps: true },
);

bookingSchema.index({ requester: 1, startAt: 1, status: 1 });
bookingSchema.index({ teacher: 1, startAt: 1, status: 1 });

module.exports = mongoose.model("Booking", bookingSchema);
