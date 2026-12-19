const mongoose = require("mongoose");
const crypto = require("crypto");
const Booking = require("../models/Booking");
const Message = require("../models/Message");
const BookingSlot = require("../models/BookingSlot");
const Notification = require("../models/Notification");
const SkillRequest = require("../models/SkillRequest");
const Certificate = require("../models/Certificate");
const User = require("../models/User");

const {
  parseScheduleInput,
  getBookingSlots,
  getStatusTransition,
  buildActiveRequestKey,
} = require("../utils/bookingUtils");

const ACTIVE_STATUSES = ["pending", "confirmed"];
const BOOKING_SELECT = "requester invitee teacher skill startAt endAt durationMinutes message status completedBy callStartedAt callEndedAt callDurationSeconds attendancePercentage createdAt updatedAt";

function participantFilter(userId) {
  return {
    $or: [
      { requester: userId },
      { invitee: userId },
      { invitee: { $exists: false }, teacher: userId },
    ],
  };
}

function inviteeFilter(booking, userId) {
  return booking.invitee ? { invitee: userId } : { teacher: userId };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeSkill(value) {
  return typeof value === "string" ? value.trim().toLocaleLowerCase() : "";
}

async function populateBooking(booking) {
  return Booking.findById(booking._id)
    .select(BOOKING_SELECT)
    .populate("requester", "name profileImage")
    .populate("invitee", "name profileImage")
    .populate("teacher", "name profileImage")
    .populate("completedBy", "name");
}

async function notifyParticipant(userId, message, type) {
  try {
    await Notification.create({ user: userId, message, type, isRead: false });
    return "";
  } catch (error) {
    console.error("Booking notification creation failed:", error);
    return "The booking was saved, but a notification could not be created.";
  }
}

async function releaseBookingSlots(bookingId) {
  await BookingSlot.deleteMany({ booking: bookingId });
}

async function claimAcceptance(booking, teacherId) {
  const now = new Date();
  const leaseUntil = new Date(now.getTime() + 2 * 60 * 1000);
  const claimed = await Booking.findOneAndUpdate(
    {
      _id: booking._id,
      ...inviteeFilter(booking, teacherId),
      status: "pending",
      $or: [
        { acceptanceLockUntil: null },
        { acceptanceLockUntil: { $exists: false } },
        { acceptanceLockUntil: { $lte: now } },
      ],
    },
    { $set: { acceptanceLockUntil: leaseUntil } },
    { new: true },
  );
  return claimed ? { now, leaseUntil } : null;
}

async function reserveSchedule(booking) {
  const slots = getBookingSlots(booking.startAt, booking.endAt);
  const participants = [booking.requester, booking.invitee || booking.teacher].map(String);
  try {
    await BookingSlot.insertMany(
      participants.flatMap((user) =>
        slots.map((slotStart) => ({
          booking: booking._id,
          user,
          slotStart,
        })),
      ),
      { ordered: false },
    );
    return true;
  } catch (error) {
    if (error.code !== 11000 && !error.writeErrors?.some((item) => item.code === 11000)) {
      await releaseBookingSlots(booking._id);
      throw error;
    }

    const conflictingSlots = await BookingSlot.find({
      user: { $in: participants },
      slotStart: { $in: slots },
    }).select("booking user slotStart").lean();
    const hasOtherOwner = conflictingSlots.some(
      (slot) => String(slot.booking) !== String(booking._id),
    );
    if (hasOtherOwner) {
      await releaseBookingSlots(booking._id);
      return false;
    }
    return true;
  }
}

const createBooking = async (req, res) => {
  const parsed = parseScheduleInput(req.body);
  if (parsed.error) {
    return res.status(400).json({ message: parsed.error });
  }
  const { values } = parsed;
  const { requestId } = req.body;

  if (!mongoose.isValidObjectId(requestId)) {
    return res.status(400).json({
      message: "A valid accepted skill request is required to schedule a session.",
    });
  }
  if (!mongoose.isValidObjectId(values.participantId)) {
    return res.status(400).json({ message: "Participant ID is invalid." });
  }
  if (String(values.participantId) === String(req.user._id)) {
    return res.status(400).json({ message: "You cannot schedule a session with yourself." });
  }

  try {
    const acceptedRequest = await SkillRequest.findOne({
      _id: requestId,
      status: "accepted",
      $or: [
        { sender: req.user._id, receiver: values.participantId },
        { sender: values.participantId, receiver: req.user._id },
      ],
    })
      .populate("sender", "_id skillsToTeach")
      .populate("receiver", "_id skillsToTeach")
      .lean();

    if (!acceptedRequest) {
      return res.status(403).json({
        message: "You can schedule only with a participant from an accepted skill request.",
      });
    }
    if (!acceptedRequest.sender || !acceptedRequest.receiver) {
      return res.status(404).json({ message: "A session participant was not found." });
    }
    if (normalizeSkill(acceptedRequest.skill) !== normalizeSkill(values.skill)) {
      return res.status(400).json({
        message: "The session skill must match the accepted skill request.",
      });
    }

    const senderTeachesSkill = acceptedRequest.sender.skillsToTeach?.some(
      (skill) => normalizeSkill(skill) === normalizeSkill(values.skill),
    );
    const receiverTeachesSkill = acceptedRequest.receiver.skillsToTeach?.some(
      (skill) => normalizeSkill(skill) === normalizeSkill(values.skill),
    );
    const teacher = senderTeachesSkill
      ? acceptedRequest.sender
      : receiverTeachesSkill
        ? acceptedRequest.receiver
        : null;
    if (!teacher) {
      return res.status(400).json({
        message: "Neither participant lists this skill as a skill they teach.",
      });
    }

    const duplicate = await Booking.findOne({
      $or: [
        { requester: req.user._id, invitee: values.participantId },
        { requester: values.participantId, invitee: req.user._id },
        {
          requester: req.user._id,
          teacher: values.participantId,
          invitee: { $exists: false },
        },
        {
          requester: values.participantId,
          teacher: req.user._id,
          invitee: { $exists: false },
        },
      ],
      skill: new RegExp(`^\\s*${escapeRegex(values.skill)}\\s*$`, "i"),
      startAt: values.startAt,
      status: { $in: ACTIVE_STATUSES },
    }).select("_id");
    if (duplicate) {
      return res.status(409).json({
        message: "An active request already exists for this session time.",
      });
    }

    const booking = await Booking.create({
      requester: req.user._id,
      invitee: values.participantId,
      skillRequest: requestId,
      teacher: teacher._id,
      skill: values.skill,
      startAt: values.startAt,
      endAt: values.endAt,
      durationMinutes: values.durationMinutes,
      message: values.message,
      activeRequestKey: buildActiveRequestKey(
        req.user._id,
        values.participantId,
        values.skill,
        values.startAt,
      ),
    });
    const notificationWarning = await notifyParticipant(
      values.participantId,
      `${req.user.name || "A SkillHub member"} requested a ${values.skill} session.`,
      "booking",
    );
    const populated = await populateBooking(booking);
    return res.status(201).json({
      message: "Session request sent.",
      booking: populated,
      ...(notificationWarning && { warning: notificationWarning }),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "An active request already exists for this session time.",
      });
    }
    console.error("Create booking error:", error);
    return res.status(500).json({ message: "Failed to create session request." });
  }
};

const listBookings = async (req, res) => {
  try {
    const allowedViews = ["all", "upcoming", "pending", "past", "cancelled"];
    const view = req.query.view || "all";
    if (!allowedViews.includes(view)) {
      return res.status(400).json({ message: "Invalid booking filter." });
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

    const now = new Date();
    const filter = participantFilter(req.user._id);
    if (view === "upcoming") {
      filter.status = "confirmed";
      filter.endAt = { $gte: now };
    } else if (view === "pending") {
      filter.status = "pending";
    } else if (view === "past") {
      filter.$and = [
        { $or: filter.$or },
        {
          $or: [
            { status: "completed" },
            { status: "confirmed", endAt: { $lte: now } },
          ],
        },
      ];
      delete filter.$or;
    } else if (view === "cancelled") {
      filter.status = { $in: ["cancelled", "declined"] };
    }

    const [total, bookings] = await Promise.all([
      Booking.countDocuments(filter),
      Booking.find(filter)
        .sort(view === "upcoming" ? { startAt: 1 } : { startAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .select(BOOKING_SELECT)
        .populate("requester", "name profileImage")
        .populate("invitee", "name profileImage")
        .populate("teacher", "name profileImage")
        .populate("completedBy", "name"),
    ]);
    return res.json({
      bookings,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error("List bookings error:", error);
    return res.status(500).json({ message: "Failed to load bookings." });
  }
};

const getBooking = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Booking ID is invalid." });
  }
  try {
    const booking = await Booking.findOne({
      _id: req.params.id,
      ...participantFilter(req.user._id),
    })
      .select(BOOKING_SELECT)
      .populate("requester", "name profileImage")
      .populate("invitee", "name profileImage")
      .populate("teacher", "name profileImage")
      .populate("completedBy", "name");
    if (!booking) {
      return res.status(404).json({ message: "Booking not found." });
    }
    return res.json({ booking });
  } catch (error) {
    console.error("Get booking error:", error);
    return res.status(500).json({ message: "Failed to load booking." });
  }
};

const updateBookingStatus = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Booking ID is invalid." });
  }
  const nextStatus = req.body?.status;
  if (!["confirmed", "declined", "cancelled", "completed"].includes(nextStatus)) {
    return res.status(400).json({ message: "Invalid booking status." });
  }

  try {
    const booking = await Booking.findOne({
      _id: req.params.id,
      ...participantFilter(req.user._id),
    });
    if (!booking) {
      return res.status(404).json({ message: "Booking not found." });
    }

    const isRequester = String(booking.requester) === String(req.user._id);
    const isInvitee = booking.invitee
      ? String(booking.invitee) === String(req.user._id)
      : String(booking.teacher) === String(req.user._id);
    const isTeacher = String(booking.teacher) === String(req.user._id);
    const actorRole = nextStatus === "completed"
      ? isTeacher ? "teacher" : "requester"
      : isInvitee ? "invitee" : "requester";
    const transition = getStatusTransition(
      booking.status,
      nextStatus,
      actorRole,
      new Date(),
      booking.endAt,
    );
    if (!transition.valid) {
      return res.status(409).json({
        message: "This booking cannot transition to that status.",
      });
    }

    let updatedBooking;
    if (nextStatus === "confirmed") {
      if (booking.startAt.getTime() <= Date.now()) {
        return res.status(409).json({
          message: "This session time has passed and can no longer be confirmed.",
        });
      }
      const claim = await claimAcceptance(booking, req.user._id);
      if (!claim) {
        return res.status(409).json({
          message: "This booking is already being accepted or is no longer pending.",
        });
      }

      let slotsReserved = false;
      try {
        slotsReserved = await reserveSchedule(booking);
        if (!slotsReserved) {
          await Booking.updateOne(
            { _id: booking._id, status: "pending", acceptanceLockUntil: claim.leaseUntil },
            { $set: { acceptanceLockUntil: null } },
          );
          return res.status(409).json({
            message: "This time conflicts with another confirmed session for you or the requester.",
          });
        }

        updatedBooking = await Booking.findOneAndUpdate(
          {
            _id: booking._id,
            ...inviteeFilter(booking, req.user._id),
            status: "pending",
            acceptanceLockUntil: claim.leaseUntil,
          },
          {
            $set: { status: "confirmed", acceptanceLockUntil: null },
          },
          { new: true },
        );
        if (!updatedBooking) {
          await releaseBookingSlots(booking._id);
          return res.status(409).json({
            message: "This booking changed before it could be confirmed. Refresh and try again.",
          });
        }
      } catch (error) {
        if (slotsReserved) await releaseBookingSlots(booking._id);
        await Booking.updateOne(
          { _id: booking._id, status: "pending", acceptanceLockUntil: claim.leaseUntil },
          { $set: { acceptanceLockUntil: null } },
        );
        throw error;
      }
    } else {
      updatedBooking = await Booking.findOneAndUpdate(
        {
          _id: booking._id,
          status: booking.status,
          ...participantFilter(req.user._id),
        },
        {
          $set: {
            status: nextStatus,
            ...(nextStatus === "completed" && { completedBy: req.user._id }),
          },
          ...(["cancelled", "declined", "completed"].includes(nextStatus) && {
            $unset: { activeRequestKey: 1 },
          }),
        },
        { new: true },
      );
      if (!updatedBooking) {
        return res.status(409).json({
          message: "This booking changed before it could be updated. Refresh and try again.",
        });
      }
    }

    let warning = "";
    if (["cancelled", "declined", "completed"].includes(nextStatus)) {
      try {
        await releaseBookingSlots(booking._id);
      } catch (error) {
        console.error("Booking schedule lock cleanup failed:", error);
        warning = "The booking changed, but its schedule lock could not be released.";
      }
    }
    const otherParticipant = isRequester
      ? booking.invitee || booking.teacher
      : booking.requester;
    const notificationWarning = await notifyParticipant(
      otherParticipant,
      `The ${booking.skill} session request was ${nextStatus}.`,
      "booking",
    );
    const populated = await populateBooking(updatedBooking);
    return res.json({
      message: `Booking ${nextStatus}.`,
      booking: populated,
      ...((warning || notificationWarning) && {
        warning: [warning, notificationWarning].filter(Boolean).join(" "),
      }),
    });
  } catch (error) {
    console.error("Update booking status error:", error);
    return res.status(500).json({ message: "Failed to update booking." });
  }
};

const recordCallAttendance = async (req, res) => {
  const participantId = String(req.body?.participantId || "");
  const bookingId = req.body?.bookingId ? String(req.body.bookingId) : "";
  const durationSeconds = Number(req.body?.durationSeconds);
  if (
    !mongoose.isValidObjectId(participantId) ||
    (bookingId && !mongoose.isValidObjectId(bookingId)) ||
    !Number.isFinite(durationSeconds) ||
    durationSeconds < 0
  ) {
    return res.status(400).json({ message: "A valid participant and call duration are required." });
  }

  try {
    const userId = String(req.user._id);
    const bookingFilter = {
      status: { $in: ["confirmed", "completed"] },
      $or: [
        { requester: req.user._id, invitee: participantId },
        { requester: participantId, invitee: req.user._id },
      ],
    };
    if (bookingId) bookingFilter._id = bookingId;
    const booking = await Booking.findOne(bookingFilter).sort({ startAt: -1 });

    if (!booking) {
      return res.status(404).json({ message: "No active session was found for this call." });
    }

    const teacherId = String(booking.teacher);
    const learnerId = teacherId === userId ? participantId : userId;
    const safeDuration = Math.floor(durationSeconds);
    const scheduledSeconds = booking.durationMinutes * 60;
    const attendancePercentage = scheduledSeconds
      ? Math.min(100, Math.round((safeDuration / scheduledSeconds) * 100))
      : 0;
    const endedAt = new Date();

    booking.callEndedAt = endedAt;
    booking.callStartedAt = new Date(endedAt.getTime() - safeDuration * 1000);
    booking.callDurationSeconds = safeDuration;
    booking.attendancePercentage = attendancePercentage;

    booking.status = "completed";
    booking.completedBy = booking.teacher;
    booking.activeRequestKey = undefined;

    if (booking.skillRequest) {
      await SkillRequest.findOneAndUpdate(
        { _id: booking.skillRequest },
        { $set: { status: "completed" } },
      );
    }

    let certificate = null;
    let certificateMessage = null;
    let certificateMessageCreated = false;
    const skillRequest = booking.skillRequest
      ? await SkillRequest.findById(booking.skillRequest).lean()
      : null;
    if (skillRequest) {
      certificate = await Certificate.findOne({
        learner: learnerId,
        skillRequest: skillRequest._id,
      }).lean();
      if (!certificate) {
        const [learner, instructor] = await Promise.all([
          User.findById(learnerId).select("name").lean(),
          User.findById(booking.teacher).select("name").lean(),
        ]);
        if (learner && instructor) {
          try {
            certificate = await Certificate.create({
              certificateId: `SH-${crypto.randomBytes(24).toString("hex").toUpperCase()}`,
              learner: learnerId,
              instructor: booking.teacher,
              skillRequest: skillRequest._id,
              bookings: [booking._id],
              learnerName: learner.name,
              instructorName: instructor.name,
              skillName: booking.skill,
              durationSeconds: safeDuration,
              completionDate: endedAt,
            });
          } catch (error) {
            if (error.code !== 11000) throw error;
            certificate = await Certificate.findOne({
              learner: learnerId,
              skillRequest: skillRequest._id,
            }).lean();
            if (!certificate) throw error;
          }
        }
      } else if (safeDuration > (certificate.durationSeconds || 0)) {
        certificate = await Certificate.findOneAndUpdate(
          { _id: certificate._id },
          { $set: { durationSeconds: safeDuration } },
          { new: true },
        ).lean();
      }
    }

    await booking.save();

    if (certificate) {
      const certificateMessageFields =
        "certificateId learnerName instructorName skillName durationSeconds completionDate issuedAt";
      certificateMessage = await Message.findOne({ certificate: certificate._id })
        .populate("certificate", certificateMessageFields)
        .lean();
      if (!certificateMessage) {
        try {
          const createdMessage = await Message.create({
            sender: learnerId,
            receiver: booking.teacher,
            message: `Certificate earned for ${certificate.skillName}.`,
            certificate: certificate._id,
          });
          certificateMessage = {
            ...createdMessage.toObject(),
            certificate: {
              _id: certificate._id,
              certificateId: certificate.certificateId,
              learnerName: certificate.learnerName,
              instructorName: certificate.instructorName,
              skillName: certificate.skillName,
              durationSeconds: certificate.durationSeconds,
              completionDate: certificate.completionDate,
              issuedAt: certificate.issuedAt,
            },
          };
          certificateMessageCreated = true;
        } catch (error) {
          if (error.code !== 11000) throw error;
          certificateMessage = await Message.findOne({ certificate: certificate._id })
            .populate("certificate", certificateMessageFields)
            .lean();
          if (!certificateMessage) throw error;
        }
      }
    }

    return res.json({
      bookingId: String(booking._id),
      skill: booking.skill,
      callDurationSeconds: safeDuration,
      callEndedAt: endedAt,
      attendancePercentage,
      completed: true,
      certificate,
      certificateMessage,
      certificateMessageCreated,
    });
  } catch (error) {
    console.error("Record call attendance error:", error);
    return res.status(500).json({ message: "Failed to record call attendance." });
  }
};

module.exports = {
  createBooking,
  listBookings,
  getBooking,
  updateBookingStatus,
  recordCallAttendance,
};
