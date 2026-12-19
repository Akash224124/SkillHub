const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { Writable } = require("node:stream");
const Booking = require("../models/Booking");
const Certificate = require("../models/Certificate");
const LearningGoal = require("../models/LearningGoal");
const SkillRequest = require("../models/SkillRequest");
const User = require("../models/User");
const {
  downloadCertificate,
  issueCertificate,
  verifyCertificate,
} = require("../controllers/certificateController");

const certificateId = `SH-${"B".repeat(48)}`;

function responseRecorder() {
  return {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test("public verification returns certificate details without private user fields", async () => {
  const originalFindOne = Certificate.findOne;
  const certificate = {
    certificateId,
    learnerName: "Jordan Learner",
    instructorName: "Taylor Teacher",
    skillName: "Python",
    durationSeconds: 1800,
    completionDate: new Date("2030-01-02T00:00:00.000Z"),
    issuedAt: new Date("2030-01-03T00:00:00.000Z"),
    learnerEmail: "private@example.com",
  };
  try {
    Certificate.findOne = (filter) => {
      assert.deepEqual(filter, { certificateId });
      return {
        select() {
          return this;
        },
        lean: async () => certificate,
      };
    };
    const response = responseRecorder();
    await verifyCertificate({ params: { certificateId: certificateId.toLowerCase() } }, response);

    assert.equal(response.body.valid, true);
    assert.equal(response.body.learnerName, certificate.learnerName);
    assert.equal(response.body.instructorName, certificate.instructorName);
    assert.equal(response.body.skillName, certificate.skillName);
    assert.equal(response.body.durationSeconds, certificate.durationSeconds);
    assert.equal(response.body.learnerEmail, undefined);
  } finally {
    Certificate.findOne = originalFindOne;
  }
});

test("invalid public certificate IDs are rejected without a database lookup", async () => {
  const originalFindOne = Certificate.findOne;
  try {
    Certificate.findOne = () => {
      throw new Error("Invalid IDs must not query the database.");
    };
    const response = responseRecorder();
    await verifyCertificate({ params: { certificateId: "not-a-certificate" } }, response);
    assert.deepEqual(response.body, { valid: false });
  } finally {
    Certificate.findOne = originalFindOne;
  }
});

test("issuing an already-earned certificate is idempotent", async () => {
  const originalFindOne = Certificate.findOne;
  const originalCreate = Certificate.create;
  const certificate = { certificateId, skillName: "Python" };
  try {
    Certificate.findOne = () => ({
      select() {
        return this;
      },
      lean: async () => certificate,
    });
    Certificate.create = async () => {
      throw new Error("Duplicate issuance must not create another record.");
    };
    const response = responseRecorder();
    await issueCertificate(
      {
        body: {
          skillRequestId: "507f1f77bcf86cd799439011",
          learningGoalId: "507f1f77bcf86cd799439012",
        },
        user: { _id: "507f1f77bcf86cd799439013" },
      },
      response,
    );

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.certificate.certificateId, certificateId);
  } finally {
    Certificate.findOne = originalFindOne;
    Certificate.create = originalCreate;
  }
});

test("issue endpoint creates a certificate only for a fully completed journey", async () => {
  const originals = {
    certificateFindOne: Certificate.findOne,
    certificateCreate: Certificate.create,
    bookingFind: Booking.find,
    goalFind: LearningGoal.find,
    requestFindOne: SkillRequest.findOne,
    userFindById: User.findById,
  };
  const learner = "507f1f77bcf86cd799439011";
  const instructor = "507f1f77bcf86cd799439012";
  const skillRequestId = "507f1f77bcf86cd799439013";
  const learningGoalId = "507f1f77bcf86cd799439014";
  const bookingId = "507f1f77bcf86cd799439015";
  const skillRequest = {
    _id: skillRequestId,
    sender: learner,
    receiver: instructor,
    skill: "Python",
    status: "completed",
  };
  const booking = {
    _id: bookingId,
    skillRequest: skillRequestId,
    requester: learner,
    invitee: instructor,
    teacher: instructor,
    skill: "Python",
    status: "completed",
    completedBy: instructor,
    endAt: new Date("2030-01-02T12:00:00.000Z"),
    updatedAt: new Date("2030-01-02T12:00:00.000Z"),
  };
  const learningGoal = {
    _id: learningGoalId,
    user: learner,
    title: "Python",
    status: "completed",
    progress: 100,
  };
  let createdCertificate;

  try {
    Certificate.findOne = () => ({
      select() {
        return this;
      },
      lean: async () => null,
    });
    Certificate.create = async (value) => {
      createdCertificate = { _id: "507f1f77bcf86cd799439016", ...value };
      return createdCertificate;
    };
    SkillRequest.findOne = () => ({ lean: async () => skillRequest });
    Booking.find = () => ({
      sort() {
        return this;
      },
      lean: async () => [booking],
    });
    LearningGoal.find = () => ({ lean: async () => [learningGoal] });
    User.findById = () => ({
      select() {
        return this;
      },
      lean: async () => ({ _id: instructor, name: "Taylor Teacher" }),
    });

    const response = responseRecorder();
    await issueCertificate(
      {
        body: { skillRequestId, learningGoalId },
        user: { _id: learner, name: "Jordan Learner" },
      },
      response,
    );

    assert.equal(response.statusCode, 201);
    assert.equal(createdCertificate.learner, learner);
    assert.equal(createdCertificate.instructor, instructor);
    assert.equal(createdCertificate.skillRequest, skillRequestId);
    assert.deepEqual(createdCertificate.bookings, [bookingId]);
    assert.match(createdCertificate.certificateId, /^SH-[A-F0-9]{48}$/);
  } finally {
    Certificate.findOne = originals.certificateFindOne;
    Certificate.create = originals.certificateCreate;
    Booking.find = originals.bookingFind;
    LearningGoal.find = originals.goalFind;
    SkillRequest.findOne = originals.requestFindOne;
    User.findById = originals.userFindById;
  }
});

test("PDF download is scoped to the learner and streams a PDF attachment", async () => {
  const originalFindOne = Certificate.findOne;
  const learner = "507f1f77bcf86cd799439011";
  const certificate = {
    _id: "507f1f77bcf86cd799439012",
    certificateId,
    learner,
    learnerName: "Jordan Learner",
    instructorName: "Taylor Teacher",
    skillName: "Python",
    completionDate: new Date("2030-01-02T00:00:00.000Z"),
    issuedAt: new Date("2030-01-03T00:00:00.000Z"),
  };
  const chunks = [];
  const response = new Writable({
    write(chunk, encoding, callback) {
      chunks.push(Buffer.from(chunk));
      callback();
    },
  });
  response.headers = {};
  response.setHeader = (key, value) => {
    response.headers[key.toLowerCase()] = value;
  };

  try {
    Certificate.findOne = (filter) => {
      assert.deepEqual(filter, { _id: certificate._id, learner });
      return { lean: async () => certificate };
    };
    const finished = once(response, "finish");
    await downloadCertificate({
      params: { id: certificate._id },
      user: { _id: learner },
    }, response);
    await finished;

    const pdf = Buffer.concat(chunks);
    assert.equal(response.headers["content-type"], "application/pdf");
    assert.match(response.headers["content-disposition"], /\.pdf/);
    assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
    assert.ok(pdf.includes(Buffer.from("%%EOF")));
  } finally {
    Certificate.findOne = originalFindOne;
  }
});

test("certificate schema enforces one certificate per learner and request", () => {
  const uniqueJourneyIndex = Certificate.schema.indexes().some(
    ([fields, options]) =>
      fields.learner === 1 && fields.skillRequest === 1 && options.unique === true,
  );
  assert.equal(uniqueJourneyIndex, true);
  assert.notEqual(Certificate.schema.path("learningGoal").isRequired, true);
  assert.equal(Certificate.schema.path("durationSeconds").options.min, 0);
});