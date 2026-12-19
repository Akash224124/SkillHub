const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const certificateRoutes = require("../routes/certificateRoutes");

test("private certificate endpoints reject unauthenticated requests", async (context) => {
  const app = express();
  app.use(express.json());
  app.use("/api/certificates", certificateRoutes);
  const server = app.listen(0);
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));
  await new Promise((resolve) => server.once("listening", resolve));

  const baseUrl = `http://127.0.0.1:${server.address().port}/api/certificates`;
  for (const [url, method, body] of [
    [baseUrl, "GET"],
    [`${baseUrl}/eligible`, "GET"],
    [baseUrl, "POST", {}],
    [`${baseUrl}/507f1f77bcf86cd799439011/pdf`, "GET"],
  ]) {
    const response = await fetch(url, {
      method,
      ...(body && {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    });
    assert.equal(response.status, 401);
  }
});

test("public certificate verification does not require authentication", async (context) => {
  const app = express();
  app.use("/api/certificates", certificateRoutes);
  const server = app.listen(0);
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));
  await new Promise((resolve) => server.once("listening", resolve));

  const response = await fetch(
    `http://127.0.0.1:${server.address().port}/api/certificates/verify/invalid`,
  );
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { valid: false });
});