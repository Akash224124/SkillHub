const mongoose = require("mongoose");

const certificateSchema = new mongoose.Schema(
  {
    certificateId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
    },
    learner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    instructor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    skillRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SkillRequest",
      required: true,
    },
    learningGoal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LearningGoal",
    },
    bookings: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
    }],
    learnerName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    instructorName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    skillName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    durationSeconds: {
      type: Number,
      min: 0,
    },
    completionDate: {
      type: Date,
      required: true,
    },
    issuedAt: {
      type: Date,
      required: true,
      default: Date.now,
      immutable: true,
    },
  },
  { timestamps: true },
);

certificateSchema.index({ learner: 1, skillRequest: 1 }, { unique: true });

module.exports = mongoose.model("Certificate", certificateSchema);