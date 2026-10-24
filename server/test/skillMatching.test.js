const test = require("node:test");
const assert = require("node:assert/strict");
const { buildSkillMatch, normalizeSkills } = require("../utils/skillMatching");

const user = {
  _id: "learner",
  skillsToLearn: [" JavaScript ", "Python", "JAVASCRIPT"],
  skillsToTeach: ["Design"],
};

test("normalizes whitespace and case without duplicate skill matches", () => {
  const result = buildSkillMatch(
    user,
    [{ _id: "teacher", skillsToTeach: ["javascript", "  PYTHON ", "JavaScript"] }],
    "teacher",
  );

  assert.deepEqual(result[0].matchedSkills.theyCanTeach, ["JavaScript", "Python"]);
  assert.equal(result[0].compatibilityScore, 100);
  assert.deepEqual([...normalizeSkills([" Python ", "python", null]).values()], ["Python"]);
});

test("scores partial teacher overlap against distinct requested skills", () => {
  const result = buildSkillMatch(
    user,
    [{ _id: "teacher", skillsToTeach: ["python"] }],
    "teacher",
  );

  assert.equal(result[0].compatibilityScore, 50);
  assert.equal(result[0].explanation, "Can teach 1 skill you want to learn: Python.");
});

test("gives full score to reciprocal exchanges and prioritizes them", () => {
  const result = buildSkillMatch(
    user,
    [
      { _id: "one-way", name: "Avery", skillsToTeach: ["python"] },
      {
        _id: "reciprocal",
        name: "Zuri",
        skillsToTeach: ["python", "javascript"],
        skillsToLearn: ["design"],
      },
    ],
    "exchange",
  );

  assert.equal(result[0]._id, "reciprocal");
  assert.equal(result[0].compatibilityScore, 100);
  assert.equal(result[0].reciprocal, true);
  assert.match(result[0].explanation, /Reciprocal fit/);
  assert.equal(result[1].compatibilityScore, 23);
  assert.match(result[1].explanation, /Can teach you Python/);
});

test("keeps ranking deterministic for equal scores", () => {
  const candidates = [
    { _id: "b", name: "Bailey", skillsToTeach: ["python"] },
    { _id: "a", name: "Avery", skillsToTeach: ["python"] },
  ];

  assert.deepEqual(
    buildSkillMatch(user, candidates, "teacher").map((match) => match._id),
    ["a", "b"],
  );
});

test("returns no matches for empty profiles and excludes the requesting user", () => {
  assert.deepEqual(
    buildSkillMatch({ _id: "me" }, [{ _id: "other", skillsToTeach: ["Python"] }], "teacher"),
    [],
  );
  assert.deepEqual(
    buildSkillMatch(user, [{ _id: "learner", skillsToTeach: ["Python"] }], "teacher"),
    [],
  );
});

test("filters candidates to the selected skill", () => {
  const result = buildSkillMatch(
    user,
    [{ _id: "teacher", skillsToTeach: ["python"] }],
    "teacher",
    "PYTHON",
  );
  assert.deepEqual(result[0].matchedSkills.theyCanTeach, ["Python"]);
  assert.equal(result[0].compatibilityScore, 50);
});
