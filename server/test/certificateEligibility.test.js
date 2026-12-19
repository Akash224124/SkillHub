const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluateCertificateEligibility } = require("../utils/certificateEligibility");

const learner = "507f1f77bcf86cd799439011";
const instructor = "507f1f77bcf86cd799439012";
const requestId = "507f1f77bcf86cd799439013";
const goalId = "507f1f77bcf86cd799439014";
const bookingId = "507f1f77bcf86cd799439015";

const eligibleJourney = () => ({
  learnerId: learner,
  skillRequest: {
    _id: requestId,
    sender: learner,
    receiver: instructor,
    skill: "Python",
    status: "completed",
  },
  bookings: [{
    _id: bookingId,
    skillRequest: requestId,
    requester: learner,
    invitee: instructor,
    teacher: instructor,
    skill: "Python",
    status: "completed",
    completedBy: instructor,
    endAt: new Date("2030-01-02T12:00:00.000Z"),
    updatedAt: new Date("2030-01-02T12:00:00.000Z"),
  }],
  learningGoals: [{
    _id: goalId,
    user: learner,
    title: " Python ",
    status: "completed",
    progress: 100,
  }],
});

test("allows issuance only after a completed request, linked session, and matching goal", () => {
  const result = evaluateCertificateEligibility(eligibleJourney());
  assert.equal(result.eligible, true);
  assert.equal(result.instructorId, instructor);
  assert.deepEqual(result.bookings.map((booking) => booking._id), [bookingId]);
  assert.equal(result.learningGoal._id, goalId);
});

test("rejects incomplete or unrelated learning records", () => {
  const missingRequestCompletion = eligibleJourney();
  missingRequestCompletion.skillRequest.status = "accepted";
  assert.equal(evaluateCertificateEligibility(missingRequestCompletion).eligible, false);

  const missingCompletedSession = eligibleJourney();
  missingCompletedSession.bookings[0].status = "confirmed";
  assert.equal(evaluateCertificateEligibility(missingCompletedSession).eligible, false);

  const unlinkedSession = eligibleJourney();
  unlinkedSession.bookings[0].skillRequest = "507f1f77bcf86cd799439099";
  assert.equal(evaluateCertificateEligibility(unlinkedSession).eligible, false);

  const incompleteGoal = eligibleJourney();
  incompleteGoal.learningGoals[0].progress = 99;
  assert.equal(evaluateCertificateEligibility(incompleteGoal).eligible, false);
});

test("does not issue the learner's certificate to the instructor", () => {
  const journey = eligibleJourney();
  journey.learnerId = instructor;
  assert.equal(evaluateCertificateEligibility(journey).eligible, false);
});

test("accepts legacy completed bookings only when learner and instructor match the request", () => {
  const journey = eligibleJourney();
  delete journey.bookings[0].skillRequest;
  assert.equal(evaluateCertificateEligibility(journey).eligible, true);

  journey.bookings[0].teacher = "507f1f77bcf86cd799439099";
  assert.equal(evaluateCertificateEligibility(journey).eligible, false);
});