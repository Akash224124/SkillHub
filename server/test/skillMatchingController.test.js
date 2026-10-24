const test = require("node:test");
const assert = require("node:assert/strict");
const User = require("../models/User");
const Rating = require("../models/Rating");
const { getSkillMatches } = require("../controllers/userController");

const queryResult = (value) => ({
  select() {
    return this;
  },
  lean: async () => value,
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

test("recommendations are owner-scoped, paginated, and return only needed profile fields", async () => {
  const originalUserFind = User.find;
  const originalRatingFind = Rating.find;
  let userFilter;

  try {
    User.find = (filter) => {
      userFilter = filter;
      return queryResult([
        {
          _id: "requester",
          name: "Current user",
          skillsToTeach: ["Design"],
          skillsToLearn: ["Python"],
        },
        {
          _id: "teacher",
          name: "Sam",
          email: "private@example.test",
          profileImage: "",
          bio: "Likes teaching.",
          skillsToTeach: [" python "],
          skillsToLearn: [],
        },
        {
          _id: "teacher-two",
          name: "Alex",
          skillsToTeach: ["Python"],
          skillsToLearn: [],
        },
      ]);
    };
    Rating.find = () => queryResult([]);

    const response = responseRecorder();
    await getSkillMatches(
      {
        query: { mode: "teacher", page: "1", limit: "1" },
        user: {
          _id: "requester",
          skillsToTeach: ["Design"],
          skillsToLearn: ["Python"],
        },
      },
      response,
    );

    assert.equal(response.statusCode, 200);
    assert.equal(String(userFilter._id.$ne), "requester");
    assert.equal(response.body.pagination.total, 2);
    assert.equal(response.body.pagination.pages, 2);
    assert.equal(response.body.matches.length, 1);
    assert.equal(response.body.matches[0].name, "Alex");
    assert.equal(response.body.matches[0].compatibilityScore, 100);
    assert.equal("email" in response.body.matches[0], false);

    const invalidResponse = responseRecorder();
    await getSkillMatches(
      { query: { mode: "other" }, user: { _id: "requester" } },
      invalidResponse,
    );
    assert.equal(invalidResponse.statusCode, 400);
  } finally {
    User.find = originalUserFind;
    Rating.find = originalRatingFind;
  }
});
