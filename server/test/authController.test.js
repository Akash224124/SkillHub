const test = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { loginUser, registerUser } = require("../controllers/authController");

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

test("regular users authenticate with bcrypt credentials and receive the standard token shape", async () => {
  const originalFindOne = User.findOne;
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "standard-login-test-secret";
  const user = {
    _id: "507f1f77bcf86cd799439013",
    name: "Regular User",
    email: "user@example.test",
    role: "user",
    password: await bcrypt.hash("valid-user-password", 4),
  };

  try {
    User.findOne = async () => user;
    const response = responseRecorder();
    await loginUser(
      { body: { email: user.email, password: "valid-user-password" } },
      response,
    );
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.user.role, "user");
    assert.equal(
      jwt.verify(response.body.token, process.env.JWT_SECRET).userId,
      user._id,
    );

    const incorrect = responseRecorder();
    await loginUser(
      { body: { email: user.email, password: "incorrect-password" } },
      incorrect,
    );
    assert.equal(incorrect.statusCode, 401);
  } finally {
    User.findOne = originalFindOne;
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  }
});

test("public registration ignores a requested admin role", async () => {
  const originalFindOne = User.findOne;
  const originalCreate = User.create;
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "registration-test-secret";
  let createdUser;
  let creationInput;
  try {
    User.findOne = async () => null;
    User.create = async (data) => {
      creationInput = data;
      createdUser = {
        ...data,
        _id: "507f1f77bcf86cd799439014",
        role: "user",
      };
      return createdUser;
    };
    const response = responseRecorder();
    await registerUser(
      {
        body: {
          name: "New User",
          email: "new@example.test",
          password: "new-user-password",
          role: "admin",
        },
      },
      response,
    );

    assert.equal(response.statusCode, 201);
    assert.equal(creationInput.role, undefined);
    assert.equal(createdUser.role, "user");
    assert.equal(response.body.user.role, "user");
    assert.equal(await bcrypt.compare("new-user-password", createdUser.password), true);
  } finally {
    User.findOne = originalFindOne;
    User.create = originalCreate;
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  }
});
