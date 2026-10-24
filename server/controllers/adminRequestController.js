const SkillRequest = require("../models/SkillRequest");
const mongoose = require("mongoose");

const getAllRequests = async (req, res) => {
  try {
    const requests = await SkillRequest.find()
      .populate("sender", "name email")
      .populate("receiver", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json(requests);
  } catch (error) {
    console.error("Get admin requests error:", error);

    res.status(500).json({
      message: "Failed to get requests",
    });
  }
};

const updateRequestStatus = async (req, res) => {
  try {
    const status = req.body?.status;
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Request ID is invalid." });
    }
    if (!["pending", "accepted", "rejected", "completed"].includes(status)) {
      return res.status(400).json({ message: "Request status is invalid." });
    }

    const request = await SkillRequest.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    )
      .populate("sender", "name email")
      .populate("receiver", "name email");

    if (!request) {
      return res.status(404).json({
        message: "Request not found",
      });
    }

    res.status(200).json(request);
  } catch (error) {
    console.error("Update admin request error:", error);

    res.status(500).json({
      message: "Failed to update request",
    });
  }
};

module.exports = {
  getAllRequests,
  updateRequestStatus,
};