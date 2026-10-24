const User = require("../models/User");
const Rating = require("../models/Rating");
const mongoose = require("mongoose");
const fs = require("fs/promises");
const path = require("path");
const { buildSkillMatch, normalizeSkills } = require("../utils/skillMatching");

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getSkillPatterns = (skills) =>
  [...normalizeSkills(skills).values()].map(
    (skill) => new RegExp(`^\\s*${escapeRegex(skill)}\\s*$`, "i"),
  );

const getRatingSummary = async (userIds) => {
  if (!userIds.length) return new Map();
  const ratings = await Rating.find({ ratedUser: { $in: userIds } })
    .select("ratedUser rating")
    .lean();
  return ratings.reduce((summaries, item) => {
    const userId = String(item.ratedUser);
    const summary = summaries.get(userId) || { total: 0, count: 0 };
    summary.total += item.rating;
    summary.count += 1;
    summaries.set(userId, summary);
    return summaries;
  }, new Map());
};

// Get teachers by skill
const getTeachersBySkill = async (req, res) => {
  try {
    const { skill } = req.query;

    console.log("Teacher search request:", skill);

    if (!skill) {
      return res.status(400).json({
        message: "Skill is required",
      });
    }

    const teachers = await User.find({
      skillsToTeach: {
        $regex: new RegExp(`^${skill}$`, "i"),
      },
    }).select("_id name email profileImage bio skillsToTeach");

    const teacherIds = teachers.map((teacher) => teacher._id);
    const ratings = teacherIds.length
      ? await Rating.find({ ratedUser: { $in: teacherIds } })
          .select("ratedUser rating")
          .lean()
      : [];
    const ratingSummaries = ratings.reduce((summaries, item) => {
      const teacherId = String(item.ratedUser);
      const summary = summaries.get(teacherId) || { total: 0, count: 0 };
      summary.total += item.rating;
      summary.count += 1;
      summaries.set(teacherId, summary);
      return summaries;
    }, new Map());

    const teachersWithRatings = teachers.map((teacher) => {
      const summary = ratingSummaries.get(String(teacher._id));
      return {
        ...teacher.toObject(),
        ratingAverage: summary
          ? Number((summary.total / summary.count).toFixed(1))
          : null,
        ratingCount: summary?.count || 0,
      };
    });

    console.log("Teachers found:", teachers.length);

    res.json(teachersWithRatings);
  } catch (error) {
    console.error("Get teachers error:", error);

    res.status(500).json({
      message: "Failed to get teachers",
    });
  }
};

const getSkillMatches = async (req, res) => {
  try {
    const { mode, skill } = req.query;
    if (!["teacher", "exchange"].includes(mode)) {
      return res.status(400).json({
        message: "Mode must be teacher or exchange.",
      });
    }

    const userLearns = normalizeSkills(req.user.skillsToLearn);
    const userTeaches = normalizeSkills(req.user.skillsToTeach);
    const availableSkills = mode === "teacher"
      ? [...userLearns.values()]
      : [...new Map([...userLearns, ...userTeaches]).values()];

    if (skill !== undefined && typeof skill !== "string") {
      return res.status(400).json({ message: "Skill filter must be a single skill." });
    }
    if (skill && !availableSkills.some(
      (available) => available.toLocaleLowerCase() === skill.trim().toLocaleLowerCase(),
    )) {
      return res.status(400).json({
        message: "Choose a skill from your learning or teaching profile.",
      });
    }
    if (skill && (skill.trim().length > 100 || !skill.trim())) {
      return res.status(400).json({ message: "Skill filter is invalid." });
    }

    const pageText = req.query.page ?? "1";
    const limitText = req.query.limit ?? "12";
    if (!/^\d+$/.test(pageText) || !/^\d+$/.test(limitText)) {
      return res.status(400).json({ message: "Page and limit must be positive integers." });
    }
    const page = Number(pageText);
    const limit = Number(limitText);
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
      return res.status(400).json({ message: "Page must be positive and limit must be between 1 and 50." });
    }

    let learningSkills = [...userLearns.values()];
    let teachingSkills = [...userTeaches.values()];
    if (skill) {
      const selected = skill.trim().toLocaleLowerCase();
      learningSkills = learningSkills.filter((item) => item.toLocaleLowerCase() === selected);
      teachingSkills = teachingSkills.filter((item) => item.toLocaleLowerCase() === selected);
    }

    const clauses = [];
    const teachingPatterns = getSkillPatterns(learningSkills);
    if (teachingPatterns.length) {
      clauses.push({ skillsToTeach: { $in: teachingPatterns } });
    }
    if (mode === "exchange") {
      const learningPatterns = getSkillPatterns(teachingSkills);
      if (learningPatterns.length) {
        clauses.push({ skillsToLearn: { $in: learningPatterns } });
      }
    }

    const candidates = clauses.length
      ? await User.find({
          _id: { $ne: req.user._id },
          $or: clauses,
        })
          .select("_id name profileImage bio skillsToTeach skillsToLearn")
          .lean()
      : [];

    const rankedMatches = buildSkillMatch(
      req.user,
      candidates,
      mode,
      skill || "",
    );
    const total = rankedMatches.length;
    const pages = Math.ceil(total / limit);
    const matches = rankedMatches.slice((page - 1) * limit, page * limit);
    const ratingSummaries = await getRatingSummary(matches.map((match) => match._id));

    res.json({
      matches: matches.map((match) => {
        const rating = ratingSummaries.get(String(match._id));
        return {
          _id: match._id,
          name: match.name,
          profileImage: match.profileImage,
          bio: match.bio,
          compatibilityScore: match.compatibilityScore,
          reciprocal: match.reciprocal,
          matchedSkills: match.matchedSkills,
          explanation: match.explanation,
          ratingAverage: rating
            ? Number((rating.total / rating.count).toFixed(1))
            : null,
          ratingCount: rating?.count || 0,
        };
      }),
      availableSkills,
      pagination: { page, limit, total, pages },
    });
  } catch (error) {
    console.error("Get skill matches error:", error);
    res.status(500).json({ message: "Failed to get skill matches." });
  }
};

const getPublicProfile = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid profile ID." });
    }
    const user = await User.findById(req.params.id)
      .select("_id name profileImage bio skillsToTeach skillsToLearn")
      .lean();
    if (!user) {
      return res.status(404).json({ message: "Profile not found." });
    }

    const summaries = await getRatingSummary([user._id]);
    const rating = summaries.get(String(user._id));
    res.json({
      user: {
        ...user,
        ratingAverage: rating
          ? Number((rating.total / rating.count).toFixed(1))
          : null,
        ratingCount: rating?.count || 0,
      },
    });
  } catch (error) {
    console.error("Get public profile error:", error);
    res.status(500).json({ message: "Failed to get profile." });
  }
};

// Update logged-in user's skills
const updateSkills = async (req, res) => {
  try {
    const { skillsToTeach, skillsToLearn } = req.body;

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    user.skillsToTeach = Array.isArray(skillsToTeach)
      ? skillsToTeach
      : [];

    user.skillsToLearn = Array.isArray(skillsToLearn)
      ? skillsToLearn
      : [];

    await user.save();

    res.status(200).json({
      message: "Skills updated successfully",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        profileImage: user.profileImage,
        bio: user.bio,
        skillsToTeach: user.skillsToTeach,
        skillsToLearn: user.skillsToLearn,
      },
    });
  } catch (error) {
    console.error("Update skills error:", error);

    res.status(500).json({
      message: "Failed to update skills",
    });
  }
};

// Get logged-in user's latest profile
const getMyProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select(
      "_id name email role profileImage bio skillsToTeach skillsToLearn"
    );
    

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    res.json({ user });
  } catch (error) {
    console.error("Get my profile error:", error);

    res.status(500).json({
      message: "Failed to get profile",
    });
  }
};

const updateMyProfile = async (req, res) => {
  try {
    const { name, bio } = req.body;

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    if (typeof name === "string" && name.trim()) {
      user.name = name.trim();
    }

    if (typeof bio === "string") {
      user.bio = bio.trim();
    }

    await user.save();

    res.json({
      message: "Profile updated successfully",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        profileImage: user.profileImage,
        bio: user.bio,
        skillsToTeach: user.skillsToTeach,
        skillsToLearn: user.skillsToLearn,
      },
    });
  } catch (error) {
    console.error("Update profile error:", error);
    res.status(500).json({
      message: "Failed to update profile",
    });
  }
};

const removeProfilePicture = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    const previousImage = user.profileImage;
    user.profileImage = "";
    await user.save();

    let warning = "";
    if (typeof previousImage === "string" && previousImage.startsWith("/uploads/")) {
      const uploadDirectory = path.resolve(__dirname, "../uploads");
      const relativePath = previousImage.slice("/uploads/".length);
      const pathParts = relativePath.split("/");
      const imagePath = path.resolve(uploadDirectory, ...pathParts);

      if (
        pathParts.some((part) => !part || part === "." || part === ".." || part.includes("\\")) ||
        !imagePath.startsWith(`${uploadDirectory}${path.sep}`)
      ) {
        console.error("Profile picture cleanup skipped: stored upload path is invalid.");
        warning = "Your profile picture was removed, but its stored file could not be cleaned up.";
      } else {
        try {
          await fs.unlink(imagePath);
        } catch (error) {
          if (error.code !== "ENOENT") {
            console.error("Profile picture file cleanup failed:", error);
            warning = "Your profile picture was removed, but its stored file could not be cleaned up.";
          }
        }
      }
    }

    return res.json({
      message: "Profile picture removed.",
      ...(warning && { warning }),
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        profileImage: user.profileImage,
        bio: user.bio,
        skillsToTeach: user.skillsToTeach,
        skillsToLearn: user.skillsToLearn,
      },
    });
  } catch (error) {
    console.error("Remove profile picture error:", error);
    return res.status(500).json({ message: "Failed to remove profile picture." });
  }
};

module.exports = {
  getTeachersBySkill,
  getSkillMatches,
  getPublicProfile,
  updateSkills,
  getMyProfile,
  updateMyProfile,
  removeProfilePicture,
};