const express = require("express");
const router = express.Router();
const Rating = require("../models/Rating");
const authMiddleware = require("../middleware/authMiddleware");

router.get("/received", authMiddleware, async (req, res) => {
  try {
    const ratings = await Rating.find({ ratedUser: req.user._id })
      .populate("ratedBy", "name profileImage")
      .sort({ createdAt: -1 });

    const averageRating = ratings.length
      ? ratings.reduce((total, item) => total + item.rating, 0) / ratings.length
      : 0;

    res.json({
      ratings,
      averageRating: Number(averageRating.toFixed(1)),
      totalRatings: ratings.length,
    });
  } catch (error) {
    console.error("Get received ratings error:", error);
    res.status(500).json({ message: "Failed to load received ratings." });
  }
});

router.post("/", authMiddleware, async (req, res) => {
  try {
    const { ratedUser, rating, review } = req.body;

    if (!ratedUser || !rating || rating < 1 || rating > 5) {
      return res.status(400).json({
        message: "Please provide a user ID and a rating from 1 to 5.",
      });
    }

    if (String(ratedUser) === String(req.user._id)) {
      return res.status(400).json({
        message: "You cannot rate yourself.",
      });
    }

    const newRating = await Rating.create({
      ratedBy: req.user._id,
      ratedUser,
      rating,
      review: review || "",
    });

    res.status(201).json({
      message: "Rating submitted successfully!",
      rating: newRating,
    });
  } catch (error) {
    console.error("Submit rating error:", error);
    res.status(500).json({ message: "Failed to submit rating." });
  }
});

module.exports = router;