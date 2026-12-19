function idOf(value) {
  return String(value?._id || value || "");
}

function normalizeSkill(value) {
  return typeof value === "string" ? value.trim().toLocaleLowerCase() : "";
}

function evaluateCertificateEligibility({
  learnerId,
  skillRequest,
  bookings = [],
  learningGoals = [],
}) {
  const learner = idOf(learnerId);
  const skill = normalizeSkill(skillRequest?.skill);
  const requestId = idOf(skillRequest?._id);
  const requestParticipants = [
    idOf(skillRequest?.sender),
    idOf(skillRequest?.receiver),
  ];

  if (
    !learner ||
    !requestId ||
    skillRequest.status !== "completed" ||
    ![idOf(skillRequest.sender), idOf(skillRequest.receiver)].includes(learner)
  ) {
    return { eligible: false, reason: "The skill request is not completed for this learner." };
  }

  const completedBookings = bookings.filter((booking) => {
    const participants = [booking.requester, booking.invitee || booking.teacher].map(idOf);
    const linkedToRequest = booking.skillRequest
      ? idOf(booking.skillRequest) === requestId
      : requestParticipants.every((participant) => participants.includes(participant));
    return (
      booking.status === "completed" &&
      linkedToRequest &&
      normalizeSkill(booking.skill) === skill &&
      participants.includes(learner) &&
      requestParticipants.includes(idOf(booking.teacher)) &&
      idOf(booking.teacher) !== learner &&
      idOf(booking.completedBy) === idOf(booking.teacher)
    );
  });
  if (completedBookings.length === 0) {
    return { eligible: false, reason: "At least one linked learning session must be completed." };
  }

  const learningGoal = learningGoals.find(
    (goal) =>
      idOf(goal.user) === learner &&
      goal.status === "completed" &&
      goal.progress === 100 &&
      normalizeSkill(goal.title) === skill,
  );
  if (!learningGoal) {
    return { eligible: false, reason: "A matching learning goal must be completed." };
  }

  return {
    eligible: true,
    bookings: completedBookings,
    learningGoal,
    instructorId: idOf(completedBookings[0].teacher),
    completionDate: completedBookings.reduce(
      (latest, booking) =>
        new Date(booking.updatedAt || booking.endAt) > latest
          ? new Date(booking.updatedAt || booking.endAt)
          : latest,
      new Date(0),
    ),
  };
}

module.exports = { evaluateCertificateEligibility };