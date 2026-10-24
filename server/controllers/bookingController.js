const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const BookingSlot = require("../models/BookingSlot");
const Notification = require("../models/Notification");
const User = require("../models/User");
const {
  parseScheduleInput,
  getBookingSlots,
  getStatusTransition,
  buildActiveRequestKey,
} = require("../utils/bookingUtils");

const ACTIVE_STATUSES = ["pending", "confirmed"];
const BOOKING_SELECT = "requester teacher skill startAt endAt durationMinutes message status completedBy createdAt updatedAt";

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
      teacher: teacherId,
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
  const participants = [booking.requester, booking.teacher].map(String);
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

  if (!mongoose.isValidObjectId(values.teacher)) {
    return res.status(400).json({ message: "Teacher ID is invalid." });
  }
  if (String(values.teacher) === String(req.user._id)) {
    return res.status(400).json({ message: "You cannot book a session with yourself." });
  }

  try {
    const teacher = await User.findById(values.teacher)
      .select("_id name profileImage skillsToTeach")
      .lean();
    if (!teacher) {
      return res.status(404).json({ message: "Teacher not found." });
    }
    const eligibleSkill = Array.isArray(teacher.skillsToTeach) &&
      teacher.skillsToTeach.some(
        (skill) => normalizeSkill(skill) === normalizeSkill(values.skill),
      );
    if (!eligibleSkill) {
      return res.status(400).json({
        message: "This member does not list that skill as a skill they teach.",
      });
    }

    const duplicate = await Booking.findOne({
      requester: req.user._id,
      teacher: teacher._id,
      skill: new RegExp(`^\\s*${escapeRegex(values.skill)}\\s*$`, "i"),
      startAt: values.startAt,
      status: { $in: ACTIVE_STATUSES },
    }).select("_id");
    if (duplicate) {
      return res.status(409).json({
        message: "You already have an active request for this session time.",
      });
    }

    const booking = await Booking.create({
      ...values,
      requester: req.user._id,
      activeRequestKey: buildActiveRequestKey(
        req.user._id,
        teacher._id,
        values.skill,
        values.startAt,
      ),
    });
    const notificationWarning = await notifyParticipant(
      teacher._id,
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
        message: "You already have an active request for this session time.",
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
    const filter = {
      $or: [{ requester: req.user._id }, { teacher: req.user._id }],
    };
    if (view === "upcoming") {
      filter.status = "confirmed";
      filter.endAt = { $gte: now };
    } else if (view === "pending") {
      filter.status = "pending";
    } else if (view === "past") {
      filter.$or = [
        { requester: req.user._id, status: "completed" },
        { teacher: req.user._id, status: "completed" },
        { requester: req.user._id, status: "confirmed", endAt: { $lte: now } },
        { teacher: req.user._id, status: "confirmed", endAt: { $lte: now } },
      ];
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
      $or: [{ requester: req.user._id }, { teacher: req.user._id }],
    })
      .select(BOOKING_SELECT)
      .populate("requester", "name profileImage")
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
      $or: [{ requester: req.user._id }, { teacher: req.user._id }],
    });
    if (!booking) {
      return res.status(404).json({ message: "Booking not found." });
    }

    const isRequester = String(booking.requester) === String(req.user._id);
    const actorRole = isRequester ? "requester" : "teacher";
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
            teacher: req.user._id,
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
          $or: [{ requester: req.user._id }, { teacher: req.user._id }],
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
    const otherParticipant = isRequester ? booking.teacher : booking.requester;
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

module.exports = {
  createBooking,
  listBookings,
  getBooking,
  updateBookingStatus,
};
