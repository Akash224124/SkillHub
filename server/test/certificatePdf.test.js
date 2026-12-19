const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { createCertificatePdf } = require("../utils/certificatePdf");

test("generates a downloadable PDF certificate with the SkillHub logo", async () => {
  const certificate = {
    certificateId: `SH-${"A".repeat(48)}`,
    learnerName: "Jordan Learner",
    instructorName: "Taylor Teacher",
    skillName: "Python",
    durationSeconds: 2400,
    completionDate: new Date("2030-01-02T00:00:00.000Z"),
    issuedAt: new Date("2030-01-03T00:00:00.000Z"),
  };
  const logoPath = path.resolve(
    __dirname,
    "../../client/public/image/skillhub-logo.png",
  );
  const document = createCertificatePdf(
    certificate,
    `http://localhost:5173/verify/${certificate.certificateId}`,
    logoPath,
  );
  const chunks = [];
  document.on("data", (chunk) => chunks.push(chunk));
  const finished = new Promise((resolve, reject) => {
    document.on("end", resolve);
    document.on("error", reject);
  });
  document.end();
  await finished;

  const pdf = Buffer.concat(chunks);
  assert.ok(pdf.length > 1000);
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
  assert.ok(pdf.includes(Buffer.from("%%EOF")));
});