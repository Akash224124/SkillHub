const SkillRequest = require("../models/SkillRequest");
const Notification = require("../models/Notification");

// Send a skill request
const sendRequest = async (req, res) => {
  try {
    const { receiver, skill, message } = req.body;

    if (!receiver || !skill) {
      return res.status(400).json({
        message: "Receiver and skill are required",
      });
    }

    if (receiver === req.user._id.toString()) {
      return res.status(400).json({
        message: "You cannot send a request to yourself",
      });
    }

    // Check for an existing pending request
    const existingRequest = await SkillRequest.findOne({
      sender: req.user._id,
      receiver,
      skill,
      status: "pending",
    });

    if (existingRequest) {
      return res.status(400).json({
        message: "Request already sent",
      });
    }

    const request = await SkillRequest.create({
      sender: req.user._id,
      receiver,
      skill,
      message: message || "",
    });

    const populatedRequest = await SkillRequest.findById(request._id)
      .populate("sender", "name email")
      .populate("receiver", "name email");

    res.status(201).json({
      message: "Skill request sent successfully",
      request: populatedRequest,
    });
  } catch (error) {
    console.error("Send request error:", error);

    res.status(500).json({
      message: "Failed to send skill request",
    });
  }
};

// Get requests received by logged-in user
const getReceivedRequests = async (req, res) => {
  try {
    const requests = await SkillRequest.find({
      receiver: req.user._id,
    })
      .populate("sender", "name email")
      .populate("receiver", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json(requests);
  } catch (error) {
    console.error("Get received requests error:", error);

    res.status(500).json({
      message: "Failed to get received requests",
    });
  }
};

// Get requests sent by logged-in user
const getSentRequests = async (req, res) => {
  try {
    const requests = await SkillRequest.find({
      sender: req.user._id,
    })
      .populate("sender", "name email")
      .populate("receiver", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json(requests);
  } catch (error) {
    console.error("Get sent requests error:", error);

    res.status(500).json({
      message: "Failed to get sent requests",
    });
  }
};

// Get accepted connections for logged-in user
const getAcceptedConnections = async (req, res) => {
  try {
    const requests = await SkillRequest.find({
      $or: [
        { sender: req.user._id, status: "accepted" },
        { receiver: req.user._id, status: "accepted" },
      ],
    })
      .populate("sender", "name email profileImage skillsToTeach")
      .populate("receiver", "name email profileImage skillsToTeach")
      .sort({ updatedAt: -1 });

    const normalizeSkill = (value) =>
      String(value || "").trim().toLowerCase();

    const connections = requests.map((request) => {
      const sender = request.sender;
      const receiver = request.receiver;

      const senderTeachesSkill = (sender.skillsToTeach || []).some(
        (skill) =>
          normalizeSkill(skill) === normalizeSkill(request.skill),
      );

      const receiverTeachesSkill = (receiver.skillsToTeach || []).some(
        (skill) =>
          normalizeSkill(skill) === normalizeSkill(request.skill),
      );

      // Prefer the participant who lists this skill as a teaching skill.
      // Fall back to the receiver if neither profile matches.
      const teacher = senderTeachesSkill
        ? sender
        : receiverTeachesSkill
          ? receiver
          : receiver;

      const isSender = String(sender._id) === String(req.user._id);
      const otherUser = isSender ? receiver : sender;

      return {
        requestId: request._id,
        skill: request.skill,
        teacherId: teacher._id,
        user: otherUser,
      };
    });

    return res.status(200).json(connections);
  } catch (error) {
    console.error("Get accepted requests error:", error);
    return res.status(500).json({
      message: "Failed to get accepted connections",
    });
  }
};

// Accept or reject a request
const updateRequestStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!["accepted", "rejected", "completed"].includes(status)) {
      return res.status(400).json({
        message: "Invalid request status",
      });
    }

    const request = await SkillRequest.findOne({
      _id: req.params.id,
      receiver: req.user._id,
    });

    if (!request) {
      return res.status(404).json({
        message: "Skill request not found",
      });
    }

    request.status = status;
    await request.save();

    // Create notification for the person who sent the request
    await Notification.create({
      user: request.sender,
      message: `Your ${request.skill} skill request was ${status}.`,
      type: "request",
      isRead: false,
    });

    const populatedRequest = await SkillRequest.findById(request._id)
      .populate("sender", "name email")
      .populate("receiver", "name email");

    res.status(200).json({
      message: `Request ${status} successfully`,
      request: populatedRequest,
    });
  } catch (error) {
    console.error("Update request error:", error);

    res.status(500).json({
      message: "Failed to update request",
    });
  }
};

module.exports = {
  sendRequest,
  getReceivedRequests,
  getSentRequests,
  getAcceptedConnections,
  updateRequestStatus,
};