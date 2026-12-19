const Message = require("../models/Message");
const SkillRequest = require("../models/SkillRequest");
const User = require("../models/User");
const fs = require("fs/promises");
const mongoose = require("mongoose");
const path = require("path");

const removeUploadedFile = async (file) => {
  if (!file?.path) return;

  try {
    await fs.unlink(file.path);
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Failed to remove unclaimed chat attachment:", error);
    }
  }
};

const sendMessage = async (req, res) => {
  try {
    const { sender, receiver, message } = req.body;

    const newMessage = await Message.create({
      sender,
      receiver,
      message,
    });

    res.status(201).json(newMessage);
  } catch (error) {
    console.error("Send message error:", error);

    res.status(500).json({
      message: "Failed to send message",
    });
  }
};

const sendAttachment = async (req, res) => {
  try {
    const receiverId = req.body.receiver;
    const text =
      typeof req.body.message === "string" ? req.body.message.trim() : "";

    if (!req.file) {
      return res
        .status(400)
        .json({ message: "Please choose a file to share." });
    }

    if (!mongoose.isValidObjectId(receiverId)) {
      await removeUploadedFile(req.file);
      return res
        .status(400)
        .json({ message: "A valid chat recipient is required." });
    }

    if (text.length > 2000) {
      await removeUploadedFile(req.file);
      return res
        .status(400)
        .json({ message: "Message text must be 2000 characters or fewer." });
    }

    const recipient = await User.findById(receiverId).select("_id");
    if (!recipient) {
      await removeUploadedFile(req.file);
      return res.status(404).json({ message: "Chat recipient not found." });
    }

    const acceptedConnection = await SkillRequest.exists({
      status: "accepted",
      $or: [
        { sender: req.user._id, receiver: receiverId },
        { sender: receiverId, receiver: req.user._id },
      ],
    });

    if (!acceptedConnection) {
      await removeUploadedFile(req.file);
      return res
        .status(403)
        .json({ message: "You can only share files with accepted connections." });
    }

    const originalName = path
      .basename(req.file.originalname.replace(/\\/g, "/"))
      .replace(/[\u0000-\u001f\u007f]/g, "")
      .slice(0, 255);
    const attachment = {
      url: `/uploads/chat/${path.basename(req.file.filename)}`,
      name: originalName || "shared-file",
      type: req.file.mimetype,
      size: req.file.size,
    };

    const newMessage = await Message.create({
      sender: req.user._id,
      receiver: receiverId,
      message: text,
      attachment,
    });

    return res.status(201).json(newMessage);
  } catch (error) {
    await removeUploadedFile(req.file);
    console.error("Send chat attachment error:", error);

    return res.status(500).json({
      message: "Failed to share attachment.",
    });
  }
};

const getMessages = async (req, res) => {
  try {
    const { user1, user2 } = req.query;

    const messages = await Message.find({
      $or: [
        { sender: user1, receiver: user2 },
        { sender: user2, receiver: user1 },
      ],
    })
      .populate(
        "certificate",
        "certificateId learnerName instructorName skillName durationSeconds completionDate issuedAt",
      )
      .sort({ createdAt: 1 });

    res.status(200).json(messages);
  } catch (error) {
    console.error("Get messages error:", error);

    res.status(500).json({
      message: "Failed to get messages",
    });
  }
};

module.exports = {
  sendMessage,
  sendAttachment,
  getMessages,
};