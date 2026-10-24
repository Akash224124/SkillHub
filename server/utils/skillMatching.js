function normalizeSkills(skills) {
  const normalized = new Map();
  if (!Array.isArray(skills)) return normalized;

  for (const skill of skills) {
    if (typeof skill !== "string") continue;
    const display = skill.trim();
    const key = display.toLocaleLowerCase();
    if (key && !normalized.has(key)) {
      normalized.set(key, display);
    }
  }
  return normalized;
}

function overlap(requestedSkills, candidateSkills) {
  const matches = [];
  for (const [key, display] of requestedSkills) {
    const candidateDisplay = candidateSkills.get(key);
    if (candidateDisplay) matches.push(display);
  }
  return matches;
}

function buildSkillMatch(user, candidates, mode, selectedSkill = "") {
  if (mode !== "teacher" && mode !== "exchange") {
    throw new Error("Unsupported skill matching mode.");
  }

  const userLearns = normalizeSkills(user?.skillsToLearn);
  const userTeaches = normalizeSkills(user?.skillsToTeach);
  const selectedKey = typeof selectedSkill === "string"
    ? selectedSkill.trim().toLocaleLowerCase()
    : "";

  const requestedForTeaching = userLearns;
  const requestedForLearning = userTeaches;

  const matches = [];
  for (const candidate of Array.isArray(candidates) ? candidates : []) {
    if (
      !candidate?._id ||
      String(candidate._id) === String(user?._id) ||
      (selectedKey &&
        !requestedForTeaching.has(selectedKey) &&
        !requestedForLearning.has(selectedKey))
    ) {
      continue;
    }

    const candidateTeaches = normalizeSkills(candidate.skillsToTeach);
    const candidateLearns = normalizeSkills(candidate.skillsToLearn);
    const theyCanTeach = overlap(requestedForTeaching, candidateTeaches);
    const theyWantToLearn = mode === "exchange"
      ? overlap(requestedForLearning, candidateLearns)
      : [];
    if (
      selectedKey &&
      !theyCanTeach.some((item) => item.toLocaleLowerCase() === selectedKey) &&
      !theyWantToLearn.some((item) => item.toLocaleLowerCase() === selectedKey)
    ) {
      continue;
    }

    const availableDirections = [
      requestedForTeaching.size > 0
        ? { matched: theyCanTeach.length, possible: requestedForTeaching.size }
        : null,
      mode === "exchange" && requestedForLearning.size > 0
        ? { matched: theyWantToLearn.length, possible: requestedForLearning.size }
        : null,
    ].filter(Boolean);

    const totalPossible = availableDirections.reduce(
      (total, direction) => total + direction.possible,
      0,
    );
    const totalMatched = availableDirections.reduce(
      (total, direction) => total + direction.matched,
      0,
    );
    if (!totalMatched || !totalPossible) continue;

    const reciprocal = theyCanTeach.length > 0 && theyWantToLearn.length > 0;
    const coverage = totalMatched / totalPossible;
    const score =
      mode === "teacher"
        ? Math.round(coverage * 100)
        : availableDirections.length === 1
          ? Math.round(coverage * 100)
          : Math.round(reciprocal ? 70 + coverage * 30 : coverage * 70);

    let explanation;
    if (mode === "teacher") {
      explanation = `Can teach ${theyCanTeach.length} skill${theyCanTeach.length === 1 ? "" : "s"} you want to learn: ${theyCanTeach.join(", ")}.`;
    } else if (reciprocal) {
      explanation = `Reciprocal fit: they can teach you ${theyCanTeach.join(", ")}, and they want to learn ${theyWantToLearn.join(", ")} from you.`;
    } else if (theyCanTeach.length) {
      explanation = `Can teach you ${theyCanTeach.join(", ")}.`;
    } else {
      explanation = `They want to learn ${theyWantToLearn.join(", ")} from you.`;
    }

    matches.push({
      ...candidate,
      compatibilityScore: Math.min(100, Math.max(0, score)),
      reciprocal,
      matchedSkills: { theyCanTeach, theyWantToLearn },
      explanation,
    });
  }

  return matches.sort((first, second) =>
    second.compatibilityScore - first.compatibilityScore ||
    Number(second.reciprocal) - Number(first.reciprocal) ||
    (second.matchedSkills.theyCanTeach.length +
      second.matchedSkills.theyWantToLearn.length) -
      (first.matchedSkills.theyCanTeach.length +
        first.matchedSkills.theyWantToLearn.length) ||
    String(first.name || "").localeCompare(String(second.name || ""), "en", {
      sensitivity: "base",
    }) ||
    String(first._id).localeCompare(String(second._id)),
  );
}

module.exports = { normalizeSkills, buildSkillMatch };
