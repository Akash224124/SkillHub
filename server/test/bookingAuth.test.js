const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const bookingRoutes = require("../routes/bookingRoutes");

test("booking list and create endpoints reject unauthenticated requests", async (context) => {
  const app = express();
  app.use(express.json());
  app.use("/api/bookings", bookingRoutes);
  const server = app.listen(0);
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));
  await new Promise((resolve) => server.once("listening", resolve));

  const baseUrl = `http://127.0.0.1:${server.address().port}/api/bookings`;
  for (const [url, method, body] of [
    [baseUrl, "GET"],
    [baseUrl, "POST", { teacher: "507f1f77bcf86cd799439011" }],
  ]) {
    const response = await fetch(url, {
      method,
      ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
    assert.equal(response.status, 401);
    assert.equal((await response.json()).message, "Not authorized, token missing");
  }
});
