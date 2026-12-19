const test = require("node:test");
const assert = require("node:assert/strict");
const Booking = require("../models/Booking");
const BookingSlot = require("../models/BookingSlot");
const Certificate = require("../models/Certificate");
const Message = require("../models/Message");
const Notification = require("../models/Notification");
const SkillRequest = require("../models/SkillRequest");
const User = require("../models/User");
const {
  getBooking,
  recordCallAttendance,
  updateBookingStatus,
} = require("../controllers/bookingController");

const queryResult = (value) => ({
  select() {
    return this;
  },
  populate() {
    return this;
  },
  then(resolve, reject) {
    return Promise.resolve(value).then(resolve, reject);
  },
});

const responseRecorder = () => ({
  statusCode: 200,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test("booking detail lookup scopes queries to authenticated participants", async () => {
  const originalFindOne = Booking.findOne;
  const userId = "507f1f77bcf86cd799439011";
  let query;
  try {
    Booking.findOne = (filter) => {
      query = filter;
      return queryResult(null);
    };
    const response = responseRecorder();
    await getBooking(
      {
        params: { id: "507f1f77bcf86cd799439012" },
        user: { _id: userId },
      },
      response,
    );
    assert.equal(response.statusCode, 404);
    assert.deepEqual(query.$or, [
      { requester: userId },
      { invitee: userId },
      { invitee: { $exists: false }, teacher: userId },
    ]);
  } finally {
    Booking.findOne = originalFindOne;
  }
});

test("concurrent overlapping acceptance is rejected and its partial locks are released", async () => {
  const originalBookingFindOne = Booking.findOne;
  const originalBookingFindOneAndUpdate = Booking.findOneAndUpdate;
  const originalBookingUpdateOne = Booking.updateOne;
  const originalSlotInsertMany = BookingSlot.insertMany;
  const originalSlotFind = BookingSlot.find;
  const originalSlotDeleteMany = BookingSlot.deleteMany;
  const bookingId = "507f1f77bcf86cd799439013";
  const requester = "507f1f77bcf86cd799439011";
  const teacher = "507f1f77bcf86cd799439012";
  const future = new Date(Date.now() + 24 * 60 * 60 * 1000);
  future.setUTCMinutes(Math.ceil(future.getUTCMinutes() / 15) * 15, 0, 0);
  const booking = {
    _id: bookingId,
    requester,
    teacher,
    skill: "Python",
    status: "pending",
    startAt: future,
    endAt: new Date(future.getTime() + 60 * 60 * 1000),
  };
  let released = 0;
  let updateCalls = 0;

  try {
    Booking.findOne = () => Promise.resolve(booking);
    Booking.findOneAndUpdate = async (filter, update) => {
      updateCalls += 1;
      if (updateCalls === 1) {
        return { ...booking, acceptanceLockUntil: update.$set.acceptanceLockUntil };
      }
      return { ...booking, ...update.$set };
    };
    Booking.updateOne = async () => ({ acknowledged: true });
    BookingSlot.insertMany = async () => {
      const error = new Error("duplicate slot");
      error.code = 11000;
      throw error;
    };
    BookingSlot.find = () => ({
      select() {
        return this;
      },
      lean: async () => [
        { booking: "507f1f77bcf86cd799439099", user: requester, slotStart: future },
      ],
    });

    BookingSlot.deleteMany = async () => {
      released += 1;
      return { deletedCount: 1 };
    };

    const response = responseRecorder();
    await updateBookingStatus(
      {
        params: { id: bookingId },
        body: { status: "confirmed" },
        user: { _id: teacher },
      },
      response,
    );

    assert.equal(response.statusCode, 409);
    assert.match(response.body.message, /conflicts/);
    assert.equal(released, 1);
    assert.equal(updateCalls, 1);
  } finally {
    Booking.findOne = originalBookingFindOne;
    Booking.findOneAndUpdate = originalBookingFindOneAndUpdate;
    Booking.updateOne = originalBookingUpdateOne;
    BookingSlot.insertMany = originalSlotInsertMany;
    BookingSlot.find = originalSlotFind;
    BookingSlot.deleteMany = originalSlotDeleteMany;
  }
});

test("a short ended call completes the booking and saves a certificate chat message without a goal", async () => {
  const originals = {
    bookingFindOne: Booking.findOne,
    certificateFindOne: Certificate.findOne,
    certificateCreate: Certificate.create,
    messageFindOne: Message.findOne,
    messageCreate: Message.create,
    requestFindOneAndUpdate: SkillRequest.findOneAndUpdate,
    requestFindById: SkillRequest.findById,
    userFindById: User.findById,
  };
  const learner = "507f1f77bcf86cd799439011";
  const instructor = "507f1f77bcf86cd799439012";
  const skillRequestId = "507f1f77bcf86cd799439013";
  const booking = {
    _id: "507f1f77bcf86cd799439014",
    requester: learner,
    invitee: instructor,
    teacher: instructor,
    skillRequest: skillRequestId,
    skill: "Python",
    durationMinutes: 30,
    status: "confirmed",
    save: async () => {},
  };
  let createdCertificate;
  let createdMessage;
  let attendanceBookingFilter;

  try {
    Booking.findOne = (filter) => {
      attendanceBookingFilter = filter;
      return { sort: async () => booking };
    };
    SkillRequest.findOneAndUpdate = async () => ({ acknowledged: true });
    SkillRequest.findById = () => ({
      lean: async () => ({ _id: skillRequestId }),
    });
    Certificate.findOne = () => ({
      lean: async () => null,
    });
    Certificate.create = async (value) => {
      createdCertificate = { _id: "507f1f77bcf86cd799439015", ...value };
      return createdCertificate;
    };
    User.findById = (id) => ({
      select() {
        return this;
      },
      lean: async () => ({
        _id: id,
        name: String(id) === learner ? "Jordan Learner" : "Taylor Teacher",
      }),
    });
    Message.findOne = () => ({
      populate() {
        return this;
      },
      lean: async () => null,
    });
    Message.create = async (value) => {
      createdMessage = {
        _id: "507f1f77bcf86cd799439016",
        ...value,
        toObject() {
          return {
            _id: this._id,
            sender: this.sender,
            receiver: this.receiver,
            message: this.message,
            certificate: this.certificate,
          };
        },
      };
      return createdMessage;
    };

    const response = responseRecorder();
    await recordCallAttendance(
      {
        body: {
          participantId: instructor,
          bookingId: booking._id,
          durationSeconds: 42,
        },
        user: { _id: learner },
      },
      response,
    );

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.completed, true);
    assert.equal(response.body.attendancePercentage, 2);
    assert.equal(attendanceBookingFilter._id, booking._id);
    assert.equal(response.body.bookingId, booking._id);
    assert.equal(response.body.skill, booking.skill);
    assert.equal(response.body.callDurationSeconds, 42);
    assert.ok(response.body.callEndedAt instanceof Date);
    assert.equal(booking.status, "completed");
    assert.equal(createdCertificate.durationSeconds, 42);
    assert.equal(Object.hasOwn(createdCertificate, "learningGoal"), false);
    assert.equal(createdMessage.sender, learner);
    assert.equal(createdMessage.receiver, instructor);
    assert.equal(response.body.certificateMessageCreated, true);
    assert.equal(response.body.certificateMessage.certificate.durationSeconds, 42);
  } finally {
    Booking.findOne = originals.bookingFindOne;
    Certificate.findOne = originals.certificateFindOne;
    Certificate.create = originals.certificateCreate;
    Message.findOne = originals.messageFindOne;
    Message.create = originals.messageCreate;
    SkillRequest.findOneAndUpdate = originals.requestFindOneAndUpdate;
    SkillRequest.findById = originals.requestFindById;
    User.findById = originals.userFindById;
  }
});
