const test = require("node:test");
const assert = require("node:assert/strict");
const User = require("../models/User");
const {
  getAllUsers,
  updateUserRole,
  deleteUser,
} = require("../controllers/adminUserController");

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

test("admin user search validates filters and paginates without selecting passwords", async () => {
  const originals = {
    find: User.find,
    countDocuments: User.countDocuments,
  };
  let filter;
  let selected;
  try {
    User.countDocuments = async (query) => {
      filter = query;
      return 0;
    };
    User.find = () => ({
      select(fields) {
        selected = fields;
        return this;
      },
      sort() { return this; },
      skip() { return this; },
      limit() { return this; },
      lean: async () => [],
    });
    const response = responseRecorder();
    await getAllUsers({ query: { search: "sam", role: "admin", page: "1", limit: "10" } }, response);
    assert.equal(response.statusCode, 200);
    assert.deepEqual(filter.role, "admin");
    assert.equal(filter.$or[0].name.$regex, "sam");
    assert.equal(selected.includes("password"), false);
    assert.deepEqual(response.body.pagination, { page: 1, limit: 10, total: 0, pages: 0 });

    const invalid = responseRecorder();
    await getAllUsers({ query: { role: "suspended" } }, invalid);
    assert.equal(invalid.statusCode, 400);
  } finally {
    User.find = originals.find;
    User.countDocuments = originals.countDocuments;
  }
});

test("admin role changes prevent self-demotion and removal of the last administrator", async () => {
  const originals = {
    findById: User.findById,
    countDocuments: User.countDocuments,
  };
  let user;
  try {
    User.findById = async () => user;
    User.countDocuments = async () => 1;
    const selfResponse = responseRecorder();
    await updateUserRole(
      {
        params: { id: "507f1f77bcf86cd799439011" },
        body: { role: "user" },
        user: { _id: "507f1f77bcf86cd799439011" },
      },
      selfResponse,
    );
    assert.equal(selfResponse.statusCode, 409);

    user = {
      _id: "507f1f77bcf86cd799439011",
      role: "admin",
      async save() {},
      async deleteOne() {},
    };
    const demoteResponse = responseRecorder();
    await updateUserRole(
      { params: { id: "507f1f77bcf86cd799439011" }, body: { role: "user" }, user: { _id: "other-admin" } },
      demoteResponse,
    );
    assert.equal(demoteResponse.statusCode, 409);

    const deleteResponse = responseRecorder();
    await deleteUser(
      { params: { id: "507f1f77bcf86cd799439011" }, user: { _id: "other-admin" } },
      deleteResponse,
    );
    assert.equal(deleteResponse.statusCode, 409);
  } finally {
    User.findById = originals.findById;
    User.countDocuments = originals.countDocuments;
  }
});

test("concurrent administrator changes cannot remove the last administrator", async () => {
  const originals = {
    findById: User.findById,
    countDocuments: User.countDocuments,
  };
  const users = new Map([
    ["507f1f77bcf86cd799439011", { role: "admin" }],
    ["507f1f77bcf86cd799439012", { role: "admin" }],
  ]);
  try {
    User.findById = async (id) => {
      const record = users.get(String(id));
      return {
        _id: id,
        role: record.role,
        async save() {
          record.role = this.role;
        },
      };
    };
    User.countDocuments = async () =>
      [...users.values()].filter((user) => user.role === "admin").length;

    const responses = [responseRecorder(), responseRecorder()];
    await Promise.all([
      updateUserRole(
        {
          params: { id: "507f1f77bcf86cd799439012" },
          body: { role: "user" },
          user: { _id: "507f1f77bcf86cd799439011" },
        },
        responses[0],
      ),
      updateUserRole(
        {
          params: { id: "507f1f77bcf86cd799439011" },
          body: { role: "user" },
          user: { _id: "507f1f77bcf86cd799439012" },
        },
        responses[1],
      ),
    ]);

    assert.deepEqual(responses.map((response) => response.statusCode).sort(), [200, 409]);
    assert.equal(
      [...users.values()].filter((user) => user.role === "admin").length,
      1,
    );
  } finally {
    User.findById = originals.findById;
    User.countDocuments = originals.countDocuments;
  }
});

test("admin role changes reject invalid IDs and role names", async () => {
  const invalidId = responseRecorder();
  await updateUserRole(
    { params: { id: "not-an-id" }, body: { role: "admin" }, user: { _id: "admin" } },
    invalidId,
  );
  assert.equal(invalidId.statusCode, 400);

  const invalidRole = responseRecorder();
  await updateUserRole(
    { params: { id: "507f1f77bcf86cd799439011" }, body: { role: "superadmin" }, user: { _id: "admin" } },
    invalidRole,
  );
  assert.equal(invalidRole.statusCode, 400);
});
