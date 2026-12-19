const SLOT_MS = 15 * 60 * 1000;
const MIN_DURATION_MINUTES = 30;
const MAX_DURATION_MINUTES = 180;
const MIN_BOOKING_LEAD_TIME_MS = 60 * 1000;

function parseScheduleInput(body, now = new Date()) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "A booking request is required." };
  }

  const allowedFields = new Set([
    "participantId",
    "teacher",
    "skill",
    "startAt",
    "durationMinutes",
    "message",
    "requestId",
]);
  const unsupported = Object.keys(body).find((key) => !allowedFields.has(key));
  if (unsupported) return { error: `Unsupported booking field: ${unsupported}.` };

  const participantId = body.participantId ?? body.teacher;
  if (typeof participantId !== "string" || !participantId.trim()) {
    return { error: "A session participant is required." };
  }
  if (typeof body.skill !== "string" || !body.skill.trim() || body.skill.trim().length > 100) {
    return { error: "Skill is required and must be 100 characters or fewer." };
  }
  if (
    typeof body.startAt !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(body.startAt)
  ) {
    return { error: "Start time must be an ISO date-time with an explicit timezone." };
  }
  const startAt = new Date(body.startAt);
  if (Number.isNaN(startAt.getTime())) {
    return { error: "Start time is invalid." };
  }
  const dateParts = body.startAt.match(/^(\d{4})-(\d{2})-(\d{2})T/);
  const calendarDate = new Date(Date.UTC(
    Number(dateParts[1]),
    Number(dateParts[2]) - 1,
    Number(dateParts[3]),
  ));
  if (
    calendarDate.getUTCFullYear() !== Number(dateParts[1]) ||
    calendarDate.getUTCMonth() + 1 !== Number(dateParts[2]) ||
    calendarDate.getUTCDate() !== Number(dateParts[3])
  ) {
    return { error: "Start time is invalid." };
  }
  if (startAt.getTime() < now.getTime() + MIN_BOOKING_LEAD_TIME_MS) {
    return { error: "Start time must be at least one minute in the future." };
  }
  if (
    startAt.getUTCSeconds() !== 0 ||
    startAt.getUTCMilliseconds() !== 0
  ) {
    return { error: "Start time must be on a whole-minute boundary." };
  }
  if (
    !Number.isInteger(body.durationMinutes) ||
    body.durationMinutes < MIN_DURATION_MINUTES ||
    body.durationMinutes > MAX_DURATION_MINUTES ||
    body.durationMinutes % 15 !== 0
  ) {
    return { error: "Duration must be 30 to 180 minutes in 15-minute increments." };
  }
  if (body.message !== undefined && (
    typeof body.message !== "string" || body.message.length > 1000
  )) {
    return { error: "Message must be 1000 characters or fewer." };
  }

  const endAt = new Date(startAt.getTime() + body.durationMinutes * 60 * 1000);
  return {
    values: {
      participantId: participantId.trim(),
      skill: body.skill.trim(),
      startAt,
      endAt,
      durationMinutes: body.durationMinutes,
      message: (body.message || "").trim(),
    },
  };
}

function getBookingSlots(startAt, endAt) {
  const start = new Date(startAt).getTime();
  const end = new Date(endAt).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    throw new Error("A valid booking time range is required.");
  }

  const slots = [];
  const firstSlot = Math.floor(start / SLOT_MS) * SLOT_MS;
  for (let slot = firstSlot; slot < end; slot += SLOT_MS) {
    slots.push(new Date(slot));
  }
  return slots;
}

function buildActiveRequestKey(requester, teacher, skill, startAt) {
  const participants = [String(requester), String(teacher)].sort();
  return [
    ...participants,
    String(skill).trim().toLocaleLowerCase(),
    new Date(startAt).toISOString(),
  ].join(":");
}

function getStatusTransition(status, nextStatus, actorRole, now, endAt) {
  if (
    status === "pending" &&
    ["teacher", "invitee"].includes(actorRole) &&
    ["confirmed", "declined"].includes(nextStatus)
  ) {
    return { valid: true };
  }
  if (["pending", "confirmed"].includes(status) && nextStatus === "cancelled") {
    return { valid: true };
  }
  if (
    status === "confirmed" &&
    nextStatus === "completed" &&
    new Date(endAt).getTime() <= now.getTime()
  ) {
    return { valid: true };
  }
  return { valid: false };
}

module.exports = {
  MIN_DURATION_MINUTES,
  MAX_DURATION_MINUTES,
  parseScheduleInput,
  getBookingSlots,
  buildActiveRequestKey,
  getStatusTransition,
};
