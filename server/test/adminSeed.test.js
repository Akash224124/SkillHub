const test = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const User = require("../models/User");
const LegacyAdmin = require("../models/Admin");
const seedAdmin = require("../createAdmin");

const resolvedQuery = (value) => ({
  select() {
    return this;
  },
  lean: async () => value,
});

const preserveEnvironment = () => ({
  MONGO_URI: process.env.MONGO_URI,
  ADMIN_NAME: process.env.ADMIN_NAME,
  ADMIN_EMAIL: process.env.ADMIN_EMAIL,
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
});

const restoreEnvironment = (original) => {
  for (const [key, value] of Object.entries(original)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
};

test("seed migrates legacy admins without resetting hashes and is safe to rerun", async () => {
  const originalEnvironment = preserveEnvironment();
  const originals = {
    connect: mongoose.connect,
    updateMany: User.updateMany,
    find: User.find,
    insertMany: User.insertMany,
    legacyFind: LegacyAdmin.find,
  };
  const legacyAdmin = {
    name: "Legacy Admin",
    email: "legacy@example.test",
    password: await bcrypt.hash("legacy-admin-password", 4),
  };
  let migrated = [];
  let insertCount = 0;

  process.env.MONGO_URI = "mongodb://seed-test.invalid/skillhub";
  delete process.env.ADMIN_NAME;
  delete process.env.ADMIN_EMAIL;
  delete process.env.ADMIN_PASSWORD;
  mongoose.connect = async () => mongoose;
  User.updateMany = async () => ({ modifiedCount: 0 });
  User.find = () => resolvedQuery(
    migrated.map(({ email, role }) => ({ email, role })),
  );
  User.insertMany = async (records) => {
    insertCount += 1;
    migrated = records;
    return records;
  };
  LegacyAdmin.find = () => resolvedQuery([
    legacyAdmin,
    { password: "legacy-record-without-identity-fields" },
  ]);

  try {
    await seedAdmin();
    assert.equal(migrated.length, 1);
    assert.equal(migrated[0].role, "admin");
    assert.equal(migrated[0].password, legacyAdmin.password);

    await seedAdmin();
    assert.equal(insertCount, 1);
    assert.equal(migrated.length, 1);
  } finally {
    mongoose.connect = originals.connect;
    User.updateMany = originals.updateMany;
    User.find = originals.find;
    User.insertMany = originals.insertMany;
    LegacyAdmin.find = originals.legacyFind;
    restoreEnvironment(originalEnvironment);
  }
});

test("seed creates a bcrypt-hashed admin when no legacy admin exists", async () => {
  const originalEnvironment = preserveEnvironment();
  const originals = {
    connect: mongoose.connect,
    updateMany: User.updateMany,
    find: User.find,
    findOne: User.findOne,
    create: User.create,
    legacyFind: LegacyAdmin.find,
  };
  let created;

  process.env.MONGO_URI = "mongodb://seed-test.invalid/skillhub";
  process.env.ADMIN_NAME = "New Admin";
  process.env.ADMIN_EMAIL = "new-admin@example.test";
  process.env.ADMIN_PASSWORD = "secure-admin-password";
  mongoose.connect = async () => mongoose;
  User.updateMany = async () => ({ modifiedCount: 0 });
  User.find = () => resolvedQuery([]);
  User.findOne = async () => null;
  User.create = async (record) => {
    created = record;
    return record;
  };
  LegacyAdmin.find = () => resolvedQuery([]);

  try {
    await seedAdmin();
    assert.equal(created.role, "admin");
    assert.notEqual(created.password, process.env.ADMIN_PASSWORD);
    assert.equal(await bcrypt.compare(process.env.ADMIN_PASSWORD, created.password), true);
  } finally {
    mongoose.connect = originals.connect;
    User.updateMany = originals.updateMany;
    User.find = originals.find;
    User.findOne = originals.findOne;
    User.create = originals.create;
    LegacyAdmin.find = originals.legacyFind;
    restoreEnvironment(originalEnvironment);
  }
});

test("seed refuses to promote an existing standard account", async () => {
  const originalEnvironment = preserveEnvironment();
  const originals = {
    connect: mongoose.connect,
    updateMany: User.updateMany,
    find: User.find,
    findOne: User.findOne,
    create: User.create,
    legacyFind: LegacyAdmin.find,
  };
  let createCount = 0;

  process.env.MONGO_URI = "mongodb://seed-test.invalid/skillhub";
  process.env.ADMIN_NAME = "Existing User";
  process.env.ADMIN_EMAIL = "user@example.test";
  process.env.ADMIN_PASSWORD = "secure-admin-password";
  mongoose.connect = async () => mongoose;
  User.updateMany = async () => ({ modifiedCount: 0 });
  User.find = () => resolvedQuery([]);
  User.findOne = async () => ({ role: "user" });
  User.create = async () => {
    createCount += 1;
  };
  LegacyAdmin.find = () => resolvedQuery([]);

  try {
    await assert.rejects(seedAdmin(), /standard SkillHub account/);
    assert.equal(createCount, 0);
  } finally {
    mongoose.connect = originals.connect;
    User.updateMany = originals.updateMany;
    User.find = originals.find;
    User.findOne = originals.findOne;
    User.create = originals.create;
    LegacyAdmin.find = originals.legacyFind;
    restoreEnvironment(originalEnvironment);
  }
});
