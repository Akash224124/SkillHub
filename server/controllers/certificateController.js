const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Certificate = require("../models/Certificate");
const LearningGoal = require("../models/LearningGoal");
const SkillRequest = require("../models/SkillRequest");
const User = require("../models/User");
const { evaluateCertificateEligibility } = require("../utils/certificateEligibility");
const { createCertificatePdf } = require("../utils/certificatePdf");

const CERTIFICATE_SELECT =
  "certificateId learnerName instructorName skillName durationSeconds completionDate issuedAt skillRequest";

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function learnerRequestFilter(skillRequestId, learnerId) {
  return {
    _id: skillRequestId,
    $or: [{ sender: learnerId }, { receiver: learnerId }],
  };
}

function completedBookingsFilter(skillRequests) {
  const requestIds = skillRequests.map((item) => item._id);
  const participantIds = [
    ...new Set(skillRequests.flatMap((item) => [String(item.sender), String(item.receiver)])),
  ];
  const skillPatterns = [
    ...new Set(skillRequests.map((item) => String(item.skill || "").trim()).filter(Boolean)),
  ].map((skill) => new RegExp(`^\\s*${escapeRegex(skill)}\\s*$`, "i"));

  return {
    status: "completed",
    skill: { $in: skillPatterns },
    $or: [
      { skillRequest: { $in: requestIds } },
      {
        skillRequest: { $exists: false },
        $or: [
          { requester: { $in: participantIds } },
          { invitee: { $in: participantIds } },
          { teacher: { $in: participantIds } },
        ],
      },
    ],
  };
}

async function getEligibleJourney(skillRequest, learnerId, learningGoalId) {
  const [bookings, learningGoals] = await Promise.all([
    Booking.find(completedBookingsFilter([skillRequest]))
      .sort({ updatedAt: -1 })
      .lean(),
    LearningGoal.find({ user: learnerId, status: "completed", progress: 100 }).lean(),
  ]);
  const matchingGoals = learningGoalId
    ? learningGoals.filter((goal) => String(goal._id) === String(learningGoalId))
    : learningGoals;
  const eligibility = evaluateCertificateEligibility({
    learnerId,
    skillRequest,
    bookings,
    learningGoals: matchingGoals,
  });
  return { ...eligibility, bookings, learningGoals: matchingGoals };
}

function getVerificationUrl(certificateId) {
  const clientUrl = (process.env.CLIENT_URL || "http://localhost:5173").replace(/\/+$/, "");
  return `${clientUrl}/verify/${encodeURIComponent(certificateId)}`;
}

const listCertificates = async (req, res) => {
  try {
    const certificates = await Certificate.find({ learner: req.user._id })
      .select(CERTIFICATE_SELECT)
      .sort({ issuedAt: -1 })
      .lean();
    return res.json({ certificates });
  } catch (error) {
    console.error("List certificates error:", error);
    return res.status(500).json({ message: "Failed to load your certificates." });
  }
};

const listEligibleJourneys = async (req, res) => {
  try {
    const [skillRequests, learningGoals, certificates] = await Promise.all([
      SkillRequest.find({
        $or: [{ sender: req.user._id }, { receiver: req.user._id }],
      }).sort({ updatedAt: -1 }).lean(),
      LearningGoal.find({ user: req.user._id, status: "completed", progress: 100 }).lean(),
      Certificate.find({ learner: req.user._id }).select("skillRequest certificateId").lean(),
    ]);
    const completedRequests = skillRequests.filter(
      (skillRequest) => skillRequest.status === "completed",
    );
    if (completedRequests.length === 0) {
      return res.json({ journeys: [] });
    }

    const completedBookings = await Booking.find(completedBookingsFilter(completedRequests))
      .populate("teacher", "name")
      .sort({ updatedAt: -1 })
      .lean();
    const issuedByRequest = new Map(
      certificates.map((certificate) => [
        String(certificate.skillRequest),
        certificate.certificateId,
      ]),
    );
    const journeys = completedRequests.flatMap((skillRequest) => {
      const eligibility = evaluateCertificateEligibility({
        learnerId: req.user._id,
        skillRequest,
        bookings: completedBookings,
        learningGoals,
      });
      if (!eligibility.eligible) return [];
      const instructor = completedBookings.find(
        (booking) => String(booking.teacher?._id || booking.teacher) === eligibility.instructorId,
      )?.teacher;
      return [{
        skillRequestId: skillRequest._id,
        learningGoalId: eligibility.learningGoal._id,
        skillName: skillRequest.skill,
        instructorName: instructor?.name || "SkillHub instructor",
        completedSessions: eligibility.bookings.length,
        completionDate: eligibility.completionDate,
        certificateId: issuedByRequest.get(String(skillRequest._id)) || null,
      }];
    });
    return res.json({ journeys });
  } catch (error) {
    console.error("List eligible certificates error:", error);
    return res.status(500).json({ message: "Failed to check certificate eligibility." });
  }
};

const issueCertificate = async (req, res) => {
  const { skillRequestId, learningGoalId } = req.body || {};
  if (
    !mongoose.isValidObjectId(skillRequestId) ||
    !mongoose.isValidObjectId(learningGoalId)
  ) {
    return res.status(400).json({
      message: "A valid completed skill request and learning goal are required.",
    });
  }

  try {
    const existing = await Certificate.findOne({
      learner: req.user._id,
      skillRequest: skillRequestId,
    }).select(CERTIFICATE_SELECT).lean();
    if (existing) {
      return res.json({ message: "You already earned this certificate.", certificate: existing });
    }

    const skillRequest = await SkillRequest.findOne(
      learnerRequestFilter(skillRequestId, req.user._id),
    ).lean();
    if (!skillRequest) {
      return res.status(404).json({ message: "Completed learning journey not found." });
    }
    const eligibility = await getEligibleJourney(
      skillRequest,
      req.user._id,
      learningGoalId,
    );
    if (!eligibility.eligible) {
      return res.status(409).json({ message: eligibility.reason });
    }

    const instructor = await User.findById(eligibility.instructorId)
      .select("name")
      .lean();
    if (!instructor) {
      return res.status(409).json({ message: "The instructor for this journey could not be verified." });
    }

    try {
      const certificate = await Certificate.create({
        certificateId: `SH-${crypto.randomBytes(24).toString("hex").toUpperCase()}`,
        learner: req.user._id,
        instructor: instructor._id,
        skillRequest: skillRequest._id,
        learningGoal: eligibility.learningGoal._id,
        bookings: eligibility.bookings.map((booking) => booking._id),
        learnerName: req.user.name,
        instructorName: instructor.name,
        skillName: skillRequest.skill,
        completionDate: eligibility.completionDate,
      });
      return res.status(201).json({ message: "Certificate issued.", certificate });
    } catch (error) {
      if (error.code !== 11000) throw error;
      const certificate = await Certificate.findOne({
        learner: req.user._id,
        skillRequest: skillRequest._id,
      }).select(CERTIFICATE_SELECT).lean();
      if (certificate) {
        return res.json({ message: "You already earned this certificate.", certificate });
      }
      throw error;
    }
  } catch (error) {
    console.error("Issue certificate error:", error);
    return res.status(500).json({ message: "Failed to issue certificate." });
  }
};

const downloadCertificate = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Certificate ID is invalid." });
  }
  try {
    const certificate = await Certificate.findOne({
      _id: req.params.id,
      learner: req.user._id,
    }).lean();
    if (!certificate) {
      return res.status(404).json({ message: "Certificate not found." });
    }

    const logoPath = path.resolve(__dirname, "../../client/public/image/skillhub-logo.png");
    const document = createCertificatePdf(
      certificate,
      getVerificationUrl(certificate.certificateId),
      fs.existsSync(logoPath) ? logoPath : null,
    );
    document.on("error", (error) => {
      console.error("Certificate PDF generation error:", error);
      if (!res.headersSent) res.status(500).end();
      else res.destroy(error);
    });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${certificate.certificateId}.pdf"`,
    );
    document.pipe(res);
    document.end();
  } catch (error) {
    console.error("Download certificate error:", error);
    return res.status(500).json({ message: "Failed to generate certificate PDF." });
  }
};

const verifyCertificate = async (req, res) => {
  const certificateId = String(req.params.certificateId || "").trim().toUpperCase();
  if (!/^SH-[A-F0-9]{48}$/.test(certificateId)) {
    return res.json({ valid: false });
  }
  try {
    const certificate = await Certificate.findOne({ certificateId })
      .select("certificateId learnerName instructorName skillName durationSeconds completionDate issuedAt")
      .lean();
    if (!certificate) return res.json({ valid: false });
    return res.json({
      valid: true,
      certificateId: certificate.certificateId,
      learnerName: certificate.learnerName,
      instructorName: certificate.instructorName,
      skillName: certificate.skillName,
      durationSeconds: certificate.durationSeconds,
      completionDate: certificate.completionDate,
      issuedAt: certificate.issuedAt,
    });
  } catch (error) {
    console.error("Certificate verification error:", error);
    return res.status(500).json({ message: "Could not verify this certificate." });
  }
};

module.exports = {
  listCertificates,
  listEligibleJourneys,
  issueCertificate,
  downloadCertificate,
  verifyCertificate,
};