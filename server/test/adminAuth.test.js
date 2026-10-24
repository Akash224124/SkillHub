const test = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const express = require("express");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const adminRoutes = require("../routes/adminRoutes");
const protect = require("../middleware/authMiddleware");
const { requireAdmin } = require("../middleware/authMiddleware");
const { adminLogin } = require("../controllers/adminController");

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

test("all admin data and mutation endpoints reject requests without a token", async (context) => {
  const app = express();
  app.use(express.json());
  app.use("/api/admin", adminRoutes);
  const server = app.listen(0);
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/admin`;

  for (const [path, method] of [
    ["/statistics", "GET"],
    ["/users", "GET"],
    ["/users/507f1f77bcf86cd799439011/role", "PATCH"],
    ["/users/507f1f77bcf86cd799439011", "DELETE"],
    ["/requests", "GET"],
    ["/requests/507f1f77bcf86cd799439011/status", "PUT"],
  ]) {
    const response = await fetch(`${base}${path}`, {
      method,
      ...(method !== "GET" && {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "admin", status: "accepted" }),
      }),
    });
    assert.equal(response.status, 401, `${method} ${path}`);
  }
});

test("a standard user token cannot access admin APIs", async (context) => {
  const previousFindById = User.findById;
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "admin-auth-test-secret";
  User.findById = (id) => ({
    select: async () => ({ _id: id, role: "user" }),
  });

  const app = express();
  app.use("/api/admin", adminRoutes);
  const server = app.listen(0);
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));
  context.after(() => {
    User.findById = previousFindById;
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });
  await new Promise((resolve) => server.once("listening", resolve));

  const token = jwt.sign({ userId: "507f1f77bcf86cd799439011" }, process.env.JWT_SECRET);
  const response = await fetch(
    `http://127.0.0.1:${server.address().port}/api/admin/statistics`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  assert.equal(response.status, 403);
  assert.equal((await response.json()).message, "Administrator access is required.");
});

test("an admin user can pass database-backed admin authorization", async (context) => {
  const previousFindById = User.findById;
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "admin-route-test-secret";
  User.findById = (id) => ({
    select: async () => ({ _id: id, role: "admin" }),
  });

  const app = express();
  app.get("/admin-only", protect, requireAdmin, (req, res) =>
    res.json({ userId: req.user._id }),
  );
  const server = app.listen(0);
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));
  context.after(() => {
    User.findById = previousFindById;
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });
  await new Promise((resolve) => server.once("listening", resolve));

  const userId = "507f1f77bcf86cd799439011";
  const token = jwt.sign({ userId }, process.env.JWT_SECRET);
  const response = await fetch(
    `http://127.0.0.1:${server.address().port}/admin-only`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { userId });
});

test("expired access tokens receive a clear reauthentication response", async (context) => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "admin-expiry-test-secret";
  const app = express();
  app.get("/protected", protect, (_req, res) => res.sendStatus(204));
  const server = app.listen(0);
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));
  context.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });
  await new Promise((resolve) => server.once("listening", resolve));

  const expiredToken = jwt.sign(
    { userId: "507f1f77bcf86cd799439011" },
    process.env.JWT_SECRET,
    { expiresIn: -1 },
  );
  const response = await fetch(
    `http://127.0.0.1:${server.address().port}/protected`,
    { headers: { Authorization: `Bearer ${expiredToken}` } },
  );
  assert.equal(response.status, 401);
  assert.equal(
    (await response.json()).message,
    "Your session has expired. Please sign in again.",
  );
});

test("admin login uses a persisted admin role and issues a normal user-scoped JWT", async () => {
  const previousFindOne = User.findOne;
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "admin-login-test-secret";
  const password = await bcrypt.hash("secure-admin-password", 4);
  const admin = {
    _id: "507f1f77bcf86cd799439011",
    name: "Site Admin",
    email: "admin@example.test",
    role: "admin",
    password,
  };
  let query;

  try {
    User.findOne = async (filter) => {
      query = filter;
      return admin;
    };
    const response = responseRecorder();
    await adminLogin(
      { body: { name: "Site Admin", email: "ADMIN@example.test", password: "secure-admin-password" } },
      response,
    );

    assert.equal(response.statusCode, 200);
    assert.deepEqual(query, {
      name: "Site Admin",
      email: "admin@example.test",
      role: "admin",
    });
    assert.equal(jwt.verify(response.body.token, process.env.JWT_SECRET).userId, admin._id);
    assert.equal(response.body.admin.role, "admin");

    const invalid = responseRecorder();
    await adminLogin({ body: { name: "Site Admin", email: "admin@example.test" } }, invalid);
    assert.equal(invalid.statusCode, 400);

    const wrongPassword = responseRecorder();
    await adminLogin(
      { body: { name: "Site Admin", email: "admin@example.test", password: "incorrect-password" } },
      wrongPassword,
    );
    assert.equal(wrongPassword.statusCode, 401);

    User.findOne = async () => null;
    const missingAccount = responseRecorder();
    await adminLogin(
      { body: { name: "Site Admin", email: "admin@example.test", password: "secure-admin-password" } },
      missingAccount,
    );
    assert.equal(missingAccount.statusCode, 401);
    assert.equal(missingAccount.body.message, "Invalid admin name, email or password.");
  } finally {
    User.findOne = previousFindOne;
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  }
});
