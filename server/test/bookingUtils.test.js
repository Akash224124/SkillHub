const test = require("node:test");
const assert = require("node:assert/strict");
const {
  parseScheduleInput,
  getBookingSlots,
  getStatusTransition,
  buildActiveRequestKey,
} = require("../utils/bookingUtils");

const baseInput = (overrides = {}) => ({
  teacher: "507f1f77bcf86cd799439011",
  skill: "Python",
  startAt: "2030-05-10T10:00:00.000Z",
  durationMinutes: 60,
  message: "",
  ...overrides,
});

test("accepts future timezone-qualified ISO times and derives UTC end time", () => {
  const result = parseScheduleInput(baseInput(), new Date("2030-05-09T00:00:00.000Z"));
  assert.equal(result.error, undefined);
  assert.equal(result.values.startAt.toISOString(), "2030-05-10T10:00:00.000Z");
  assert.equal(result.values.endAt.toISOString(), "2030-05-10T11:00:00.000Z");
});

test("requires a one-minute lead time and accepts minute-precision start times", () => {
  const now = new Date("2030-05-10T10:00:00.000Z");
  assert.equal(
    parseScheduleInput(baseInput({ startAt: "2030-05-10T10:01:00.000Z" }), now).error,
    undefined,
  );
  assert.match(
    parseScheduleInput(baseInput({ startAt: "2030-05-10T10:00:59.000Z" }), now).error,
    /at least one minute/,
  );
  assert.equal(
    parseScheduleInput(baseInput({ startAt: "2030-05-10T10:05:00.000Z" }), now).error,
    undefined,
  );
});

test("accepts the participantId field used by the schedule form", () => {
  const result = parseScheduleInput(
    baseInput({ participantId: "507f1f77bcf86cd799439012", teacher: undefined }),
    new Date("2030-05-09T00:00:00.000Z"),
  );
  assert.equal(result.error, undefined);
  assert.equal(result.values.participantId, "507f1f77bcf86cd799439012");
});

test("rejects past, timezone-free, invalid-duration, and unsupported inputs", () => {
  assert.match(
    parseScheduleInput(baseInput(), new Date("2030-05-11T00:00:00.000Z")).error,
    /future/,
  );
  assert.match(
    parseScheduleInput(baseInput({ startAt: "2030-05-10T10:00" })).error,
    /explicit timezone/,
  );
  assert.match(
    parseScheduleInput(baseInput({ startAt: "2030-02-30T10:00:00.000Z" })).error,
    /invalid/,
  );
  assert.match(
    parseScheduleInput(baseInput({ startAt: "2030-05-10T10:00:30.000Z" })).error,
    /whole-minute boundary/,
  );
  assert.match(parseScheduleInput(baseInput({ durationMinutes: 15 })).error, /30 to 180/);
  assert.equal(parseScheduleInput(baseInput({ durationMinutes: 30 })).error, undefined);
  assert.equal(parseScheduleInput(baseInput({ durationMinutes: 45 })).error, undefined);
  assert.match(parseScheduleInput(baseInput({ durationMinutes: 195 })).error, /30 to 180/);
  assert.match(parseScheduleInput(baseInput({ owner: "untrusted" })).error, /Unsupported/);
});

test("slot generation rounds interval boundaries to catch partial overlaps", () => {
  const first = getBookingSlots(
    "2030-05-10T10:05:00.000Z",
    "2030-05-10T10:35:00.000Z",
  ).map((slot) => slot.toISOString());
  const overlapping = getBookingSlots(
    "2030-05-10T10:20:00.000Z",
    "2030-05-10T10:50:00.000Z",
  ).map((slot) => slot.toISOString());

  assert.deepEqual(first, [
    "2030-05-10T10:00:00.000Z",
    "2030-05-10T10:15:00.000Z",
    "2030-05-10T10:30:00.000Z",
  ]);
  assert.ok(first.some((slot) => overlapping.includes(slot)));
});

test("permits only role-correct status transitions and prevents early completion", () => {
  const now = new Date("2030-05-10T10:00:00.000Z");
  const futureEnd = new Date("2030-05-10T11:00:00.000Z");
  const pastEnd = new Date("2030-05-10T09:00:00.000Z");

  assert.equal(getStatusTransition("pending", "confirmed", "teacher", now, futureEnd).valid, true);
  assert.equal(getStatusTransition("pending", "confirmed", "invitee", now, futureEnd).valid, true);
  assert.equal(getStatusTransition("pending", "confirmed", "requester", now, futureEnd).valid, false);
  assert.equal(getStatusTransition("pending", "declined", "requester", now, futureEnd).valid, false);
  assert.equal(getStatusTransition("confirmed", "completed", "requester", now, futureEnd).valid, false);
  assert.equal(getStatusTransition("confirmed", "completed", "teacher", now, pastEnd).valid, true);
  assert.equal(getStatusTransition("completed", "cancelled", "requester", now, pastEnd).valid, false);
});

test("active request key is stable across case and surrounding whitespace", () => {
  const requester = "requester";
  const teacher = "teacher";
  const date = "2030-05-10T10:00:00.000Z";
  assert.equal(
    buildActiveRequestKey(requester, teacher, " Python ", date),
    buildActiveRequestKey(requester, teacher, "python", date),
  );
  assert.equal(
    buildActiveRequestKey(requester, teacher, "Python", date),
    buildActiveRequestKey(teacher, requester, "Python", date),
  );
});
