const test = require("node:test");
const assert = require("node:assert/strict");
const Booking = require("../models/Booking");
const BookingSlot = require("../models/BookingSlot");
const Notification = require("../models/Notification");
const { getBooking, updateBookingStatus } = require("../controllers/bookingController");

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
      { teacher: userId },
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
