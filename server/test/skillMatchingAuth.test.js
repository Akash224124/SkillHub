const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const userRoutes = require("../routes/userRoutes");

test("skill recommendations reject requests without authentication", async (context) => {
  const app = express();
  app.use("/api/users", userRoutes);
  const server = app.listen(0);
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));

  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();
  const response = await fetch(
    `http://127.0.0.1:${port}/api/users/teachers/matches?mode=teacher`,
  );
  const body = await response.json();

  assert.equal(response.status, 401);
  assert.equal(body.message, "Not authorized, token missing");
});
