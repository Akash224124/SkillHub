const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const fs = require("fs/promises");
const User = require("../models/User");
const userRoutes = require("../routes/userRoutes");
const { removeProfilePicture } = require("../controllers/userController");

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

test("profile-picture removal requires authentication", async (context) => {
  const app = express();
  app.use("/api/users", userRoutes);
  const server = app.listen(0);
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));
  await new Promise((resolve) => server.once("listening", resolve));

  const response = await fetch(
    `http://127.0.0.1:${server.address().port}/api/users/profile-picture`,
    { method: "DELETE" },
  );

  assert.equal(response.status, 401);
  assert.equal((await response.json()).message, "Not authorized, token missing");
});

test("removing a profile picture clears only the authenticated user's picture and deletes its local upload", async () => {
  const originalFindById = User.findById;
  const originalUnlink = fs.unlink;
  let findById;
  let deletedPath;
  const user = {
    _id: "owner-id",
    name: "Owner",
    email: "owner@example.test",
    profileImage: "/uploads/profiles/owner.png",
    bio: "",
    skillsToTeach: [],
    skillsToLearn: [],
    async save() {},
  };

  try {
    User.findById = async (id) => {
      findById = id;
      return user;
    };
    fs.unlink = async (filePath) => {
      deletedPath = filePath;
    };

    const response = responseRecorder();
    await removeProfilePicture({ user: { _id: "owner-id" } }, response);

    assert.equal(String(findById), "owner-id");
    assert.equal(response.statusCode, 200);
    assert.equal(user.profileImage, "");
    assert.equal(response.body.user.profileImage, "");
    assert.equal("password" in response.body.user, false);
    assert.match(deletedPath, /uploads[\\/]profiles[\\/]owner\.png$/);
  } finally {
    User.findById = originalFindById;
    fs.unlink = originalUnlink;
  }
});

test("removing a remote profile picture does not delete a server file", async () => {
  const originalFindById = User.findById;
  const originalUnlink = fs.unlink;
  let deleted = false;
  const user = {
    _id: "owner-id",
    name: "Owner",
    email: "owner@example.test",
    profileImage: "https://images.example.test/avatar.png",
    bio: "",
    skillsToTeach: [],
    skillsToLearn: [],
    async save() {},
  };

  try {
    User.findById = async () => user;
    fs.unlink = async () => {
      deleted = true;
    };

    const response = responseRecorder();
    await removeProfilePicture({ user: { _id: "owner-id" } }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(user.profileImage, "");
    assert.equal(deleted, false);
  } finally {
    User.findById = originalFindById;
    fs.unlink = originalUnlink;
  }
});
