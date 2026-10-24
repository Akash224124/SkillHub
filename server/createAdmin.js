require("dotenv").config({
  path: require("path").join(__dirname, ".env"),
  quiet: true,
});
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./models/User");
const LegacyAdmin = require("./models/Admin");

const seedAdmin = async () => {
  const { MONGO_URI, ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!MONGO_URI) {
    throw new Error("Set MONGO_URI in server/.env before seeding.");
  }

  await mongoose.connect(MONGO_URI);
  await User.updateMany(
    { $or: [{ role: { $exists: false } }, { role: null }] },
    { $set: { role: "user" } },
  );

  const legacyAdmins = await LegacyAdmin.find({})
    .select("name email password")
    .lean();
  const validLegacyAdmins = [];
  let skippedLegacyAdminCount = 0;
  for (const admin of legacyAdmins) {
    if (
      typeof admin.name !== "string" ||
      !admin.name.trim() ||
      typeof admin.email !== "string" ||
      !admin.email.trim() ||
      typeof admin.password !== "string"
    ) {
      skippedLegacyAdminCount += 1;
      continue;
    }
    try {
      bcrypt.getRounds(admin.password);
      validLegacyAdmins.push(admin);
    } catch {
      skippedLegacyAdminCount += 1;
    }
  }
  if (skippedLegacyAdminCount) {
    console.error(
      `Skipped ${skippedLegacyAdminCount} incomplete or invalid legacy admin record(s); no records were deleted.`,
    );
  }

  const legacyEmails = validLegacyAdmins.map((admin) => admin.email.toLowerCase());
  const existingUsers = legacyEmails.length
    ? await User.find({ email: { $in: legacyEmails } })
        .select("email role")
        .lean()
    : [];
  const usersByEmail = new Map(
    existingUsers.map((user) => [user.email.toLowerCase(), user]),
  );
  const conflicts = validLegacyAdmins.filter(
    (admin) => usersByEmail.get(admin.email.toLowerCase())?.role !== undefined &&
      usersByEmail.get(admin.email.toLowerCase())?.role !== "admin",
  );
  if (conflicts.length) {
    throw new Error(
      "A legacy admin email is already used by a standard SkillHub account. No legacy accounts were migrated.",
    );
  }

  const adminsToMigrate = validLegacyAdmins
    .filter((admin) => !usersByEmail.has(admin.email.toLowerCase()))
    .map((admin) => ({
      name: admin.name.trim(),
      email: admin.email.trim().toLowerCase(),
      password: admin.password,
      role: "admin",
    }));

  if (adminsToMigrate.length) {
    await User.insertMany(adminsToMigrate);
    console.log(`Migrated ${adminsToMigrate.length} legacy administrator account(s).`);
  } else if (validLegacyAdmins.length) {
    console.log("Legacy administrator accounts are already migrated; no changes made.");
  }

  const hasNewAdminConfig = Boolean(
    ADMIN_NAME?.trim() || ADMIN_EMAIL?.trim() || ADMIN_PASSWORD,
  );
  if (!hasNewAdminConfig && validLegacyAdmins.length) {
    return;
  }
  if (!hasNewAdminConfig && skippedLegacyAdminCount) {
    throw new Error(
      "No usable legacy admin account was found. Set ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD to create a new administrator.",
    );
  }

  const missing = [
    ["ADMIN_NAME", ADMIN_NAME?.trim()],
    ["ADMIN_EMAIL", ADMIN_EMAIL?.trim()],
    ["ADMIN_PASSWORD", ADMIN_PASSWORD],
  ]
    .filter(([, value]) => !value)
    .map(([key]) => key);
  if (missing.length) {
    throw new Error(
      `Set these variables in server/.env to create an additional admin: ${missing.join(", ")}.`,
    );
  }
  if (ADMIN_PASSWORD.length < 12) {
    throw new Error("ADMIN_PASSWORD must contain at least 12 characters.");
  }

  const email = ADMIN_EMAIL.trim().toLowerCase();
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    if (existingUser.role === "admin") {
      console.log("Administrator account already exists; no changes made.");
      return;
    }
    throw new Error("That email belongs to a standard SkillHub account. No changes were made; use an existing admin or a different email.");
  }

  const name = ADMIN_NAME.trim();
  const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, 12);
  await User.create({
    name,
    email,
    password: hashedPassword,
    role: "admin",
  });
  console.log("Administrator account created.");
};

if (require.main === module) {
  seedAdmin()
    .catch((error) => {
      console.error("Admin seed failed:", error.message);
      process.exitCode = 1;
    })
    .finally(async () => {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
    });
}

module.exports = seedAdmin;
