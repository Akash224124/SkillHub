const User = require("../models/User");
const mongoose = require("mongoose");

let adminMutationQueue = Promise.resolve();

const serializeAdminMutation = (operation) => {
  const result = adminMutationQueue.then(operation);
  adminMutationQueue = result.then(() => undefined, () => undefined);
  return result;
};

const getAllUsers = async (req, res) => {
  try {
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const role = req.query.role || "all";
    const pageText = req.query.page ?? "1";
    const limitText = req.query.limit ?? "20";

    if (search.length > 100) {
      return res.status(400).json({ message: "Search must be 100 characters or fewer." });
    }
    if (!["all", "user", "admin"].includes(role)) {
      return res.status(400).json({ message: "Role filter is invalid." });
    }
    if (!/^\d+$/.test(pageText) || !/^\d+$/.test(limitText)) {
      return res.status(400).json({ message: "Page and limit must be positive integers." });
    }
    const page = Number(pageText);
    const limit = Number(limitText);
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
      return res.status(400).json({ message: "Page must be positive and limit must be between 1 and 50." });
    }

    const filter = {};
    if (role !== "all") filter.role = role;
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { email: { $regex: escaped, $options: "i" } },
      ];
    }
    const [total, users] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter)
        .select("_id name email role profileImage bio skillsToTeach skillsToLearn createdAt")
        .sort({ createdAt: -1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    res.status(200).json({
      users,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error("Get users error:", error);

    res.status(500).json({
      message: "Failed to get users",
    });
  }
};

const updateUserRole = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "User ID is invalid." });
  }
  const { role } = req.body || {};
  if (!["user", "admin"].includes(role)) {
    return res.status(400).json({ message: "Role must be user or admin." });
  }
  if (String(req.params.id) === String(req.user._id) && role !== "admin") {
    return res.status(409).json({ message: "You cannot demote your own administrator account." });
  }

  try {
    return await serializeAdminMutation(async () => {
      const user = await User.findById(req.params.id);
      if (!user) {
        return res.status(404).json({ message: "User not found." });
      }

      if (user.role === "admin" && role !== "admin") {
        const adminCount = await User.countDocuments({ role: "admin" });
        if (adminCount <= 1) {
          return res.status(409).json({ message: "The last administrator cannot be demoted." });
        }
      }

      user.role = role;
      await user.save();
      return res.json({
        message: "User role updated.",
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
    });
  } catch (error) {
    console.error("Update user role error:", error);
    return res.status(500).json({ message: "Failed to update user role." });
  }
};

const deleteUser = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "User ID is invalid." });
  }
  if (String(req.params.id) === String(req.user._id)) {
    return res.status(409).json({ message: "You cannot delete your own administrator account." });
  }

  try {
    return await serializeAdminMutation(async () => {
      const user = await User.findById(req.params.id);

      if (!user) {
        return res.status(404).json({
          message: "User not found",
        });
      }

      if (user.role === "admin") {
        const adminCount = await User.countDocuments({ role: "admin" });
        if (adminCount <= 1) {
          return res.status(409).json({ message: "The last administrator cannot be deleted." });
        }
      }

      await user.deleteOne();
      return res.status(200).json({
        message: "User deleted successfully",
      });
    });
  } catch (error) {
    console.error("Delete user error:", error);

    res.status(500).json({
      message: "Failed to delete user",
    });
  }
};

module.exports = {
  getAllUsers,
  updateUserRole,
  deleteUser,
};