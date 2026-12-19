const express = require("express");
const mongoose = require("mongoose");
const LearningGoal = require("../models/LearningGoal");
const protect = require("../middleware/authMiddleware");

const router = express.Router();
const allowedStatuses = new Set(["not-started", "in-progress", "completed"]);
const allowedFields = new Set([
  "title",
  "description",
  "targetDate",
  "progress",
  "status",
  "milestones",
]);

function validateGoalInput(body, currentProgress = 0) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "A goal object is required." };
  }

  const unknownField = Object.keys(body).find((field) => !allowedFields.has(field));
  if (unknownField) {
    return { error: `Unsupported field: ${unknownField}.` };
  }

  const values = {};

  if (Object.hasOwn(body, "title")) {
    if (typeof body.title !== "string" || !body.title.trim() || body.title.trim().length > 120) {
      return { error: "Title is required and must be 120 characters or fewer." };
    }
    values.title = body.title.trim();
  }

  if (Object.hasOwn(body, "description")) {
    if (typeof body.description !== "string" || body.description.length > 1000) {
      return { error: "Description must be 1000 characters or fewer." };
    }
    values.description = body.description.trim();
  }

  if (Object.hasOwn(body, "targetDate")) {
    if (body.targetDate === null || body.targetDate === "") {
      values.targetDate = null;
    } else if (
      typeof body.targetDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(body.targetDate) ||
      Number.isNaN(Date.parse(body.targetDate))
    ) {
      return { error: "Target date must be a valid date." };
    } else {
      values.targetDate = new Date(body.targetDate);
      if (values.targetDate.toISOString().slice(0, 10) !== body.targetDate) {
        return { error: "Target date must be a valid date." };
      }
    }
  }

  if (Object.hasOwn(body, "progress")) {
    if (!Number.isInteger(body.progress) || body.progress < 0 || body.progress > 100) {
      return { error: "Progress must be a whole number from 0 to 100." };
    }
    values.progress = body.progress;
  }

  if (Object.hasOwn(body, "status")) {
    if (!allowedStatuses.has(body.status)) {
      return { error: "Status must be not-started, in-progress, or completed." };
    }
    const statusProgress = Object.hasOwn(body, "progress") ? body.progress : currentProgress;
    const expectedStatus =
      statusProgress === 100
        ? "completed"
        : statusProgress === 0
          ? "not-started"
          : "in-progress";
    if (body.status !== expectedStatus) {
      return { error: "Status must match the goal's progress." };
    }
    values.status = body.status;
  }

  if (Object.hasOwn(body, "milestones")) {
    if (!Array.isArray(body.milestones) || body.milestones.length > 30) {
      return { error: "Milestones must be a list of at most 30 items." };
    }

    const milestones = [];
    for (const milestone of body.milestones) {
      if (
        !milestone ||
        typeof milestone !== "object" ||
        Array.isArray(milestone) ||
        typeof milestone.title !== "string" ||
        !milestone.title.trim() ||
        milestone.title.trim().length > 120 ||
        (milestone.completed !== undefined && typeof milestone.completed !== "boolean")
      ) {
        return { error: "Each milestone needs a title and a valid completion value." };
      }
      milestones.push({
        title: milestone.title.trim(),
        completed: milestone.completed ?? false,
      });
    }
    values.milestones = milestones;

    if (milestones.length > 0) {
      const completedCount = milestones.filter((milestone) => milestone.completed).length;
      values.progress = Math.round((completedCount / milestones.length) * 100);
    }
  }

  return { values };
}

router.use(protect);

router.get("/", async (req, res) => {
  try {
    const goals = await LearningGoal.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json({ goals });
  } catch (error) {
    console.error("Get learning goals error:", error);
    res.status(500).json({ message: "Failed to load learning goals." });
  }
});

router.post("/", async (req, res) => {
  const { values, error } = validateGoalInput(req.body);
  if (error) {
    return res.status(400).json({ message: error });
  }
  if (!values.title) {
    return res.status(400).json({ message: "Title is required." });
  }

  try {
    const goal = await LearningGoal.create({ ...values, user: req.user._id });
    res.status(201).json({ message: "Learning goal created.", goal });
  } catch (createError) {
    console.error("Create learning goal error:", createError);
    res.status(500).json({ message: "Failed to create learning goal." });
  }
});

router.patch("/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid learning goal ID." });
  }

  try {
    const goal = await LearningGoal.findOne({ _id: req.params.id, user: req.user._id });
    if (!goal) {
      return res.status(404).json({ message: "Learning goal not found." });
    }

    const { values, error } = validateGoalInput(req.body, goal.progress);
    if (error) {
      return res.status(400).json({ message: error });
    }
    Object.assign(goal, values);
    await goal.save();
    res.json({ message: "Learning goal updated.", goal });
  } catch (updateError) {
    console.error("Update learning goal error:", updateError);
    res.status(500).json({ message: "Failed to update learning goal." });
  }
});

router.delete("/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid learning goal ID." });
  }

  try {
    const goal = await LearningGoal.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!goal) {
      return res.status(404).json({ message: "Learning goal not found." });
    }
    res.json({ message: "Learning goal deleted." });
  } catch (deleteError) {
    console.error("Delete learning goal error:", deleteError);
    res.status(500).json({ message: "Failed to delete learning goal." });
  }
});

module.exports = router;
