const mongoose = require("mongoose");

const milestoneSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    completed: {
      type: Boolean,
      default: false,
    },
  },
  { _id: true },
);

const learningGoalSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: 1000,
    },
    targetDate: {
      type: Date,
      default: null,
    },
    progress: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    status: {
      type: String,
      enum: ["not-started", "in-progress", "completed"],
      default: "not-started",
    },
    milestones: {
      type: [milestoneSchema],
      default: [],
    },
  },
  { timestamps: true },
);

learningGoalSchema.pre("validate", function syncStatus() {
  this.status =
    this.progress === 100
      ? "completed"
      : this.progress === 0
        ? "not-started"
        : "in-progress";
});

module.exports = mongoose.model("LearningGoal", learningGoalSchema);
