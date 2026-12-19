const fs = require("fs");
const PDFDocument = require("pdfkit");

function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return "Not recorded";
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  if (minutes === 0) return `${remainingSeconds} sec`;
  return remainingSeconds
    ? `${minutes} min ${remainingSeconds} sec`
    : `${minutes} min`;
}

function createCertificatePdf(certificate, verificationUrl, logoPath) {
  const document = new PDFDocument({
    size: "A4",
    layout: "landscape",
    margin: 0,
    info: {
      Title: "SkillHub Certificate of Achievement",
      Author: "SkillHub",
      Subject: `Achievement in ${certificate.skillName}`,
    },
  });
  const { width, height } = document.page;
  const centerWidth = width - 112;

  document.rect(22, 22, width - 44, height - 44)
    .lineWidth(2)
    .strokeColor("#1c7754")
    .stroke();
  document.rect(31, 31, width - 62, height - 62)
    .lineWidth(0.7)
    .strokeColor("#9ccab4")
    .stroke();

  if (logoPath && fs.existsSync(logoPath)) {
    document.image(logoPath, (width - 72) / 2, 48, { fit: [72, 54], align: "center" });
  } else {
    document.font("Helvetica-Bold").fontSize(15).fillColor("#1c7754")
      .text("SKILLHUB", 56, 59, { width: centerWidth, align: "center" });
  }

  document.font("Helvetica-Bold").fontSize(10).fillColor("#317a5c")
    .text("SKILLHUB  /  LEARN TOGETHER", 56, 112, {
      width: centerWidth,
      align: "center",
      characterSpacing: 1.5,
    });
  document.font("Times-Bold").fontSize(32).fillColor("#173c2c")
    .text("Certificate of Achievement", 56, 145, {
      width: centerWidth,
      align: "center",
    });
  document.font("Times-Italic").fontSize(15).fillColor("#566b60")
    .text("This certificate is proudly presented to", 56, 204, {
      width: centerWidth,
      align: "center",
    });
  document.font("Times-Bold").fontSize(30).fillColor("#10291e")
    .text(certificate.learnerName, 56, 232, {
      width: centerWidth,
      align: "center",
      ellipsis: true,
    });
  document.moveTo(width * 0.29, 276).lineTo(width * 0.71, 276)
    .lineWidth(1).strokeColor("#9ccab4").stroke();
  document.font("Helvetica").fontSize(12).fillColor("#566b60")
    .text("for successfully completing the learning journey in", 56, 293, {
      width: centerWidth,
      align: "center",
    });
  document.font("Helvetica-Bold").fontSize(21).fillColor("#1c7754")
    .text(certificate.skillName, 56, 318, {
      width: centerWidth,
      align: "center",
      ellipsis: true,
    });

  const detailY = 371;
  const detailWidth = (width - 112) / 4;
  const durationText = formatDuration(certificate.durationSeconds);
  document.font("Helvetica").fontSize(10).fillColor("#263b30");
  document.text(`Instructor: ${certificate.instructorName}`, 56, detailY, {
    width: detailWidth,
    align: "center",
  });
  document.text(
    `Completed: ${new Intl.DateTimeFormat("en-US", {
      dateStyle: "long",
      timeZone: "UTC",
    }).format(certificate.completionDate)}`,
    56 + detailWidth,
    detailY,
    { width: detailWidth, align: "center" },
  );
  document.text(`Duration: ${durationText}`, 56 + detailWidth * 2, detailY, {
    width: detailWidth,
    align: "center",
  });
  document.text(`Issued: ${new Intl.DateTimeFormat("en-US", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(certificate.issuedAt)}`, 56 + detailWidth * 3, detailY, {
    width: detailWidth,
    align: "center",
  });

  document.moveTo(width / 2 - 64, 434).lineTo(width / 2 + 64, 434)
    .lineWidth(0.8).strokeColor("#317a5c").stroke();
  document.font("Times-Italic").fontSize(13).fillColor("#173c2c")
    .text("SkillHub Learning Office", width / 2 - 100, 440, {
      width: 200,
      align: "center",
    });
  document.font("Helvetica-Bold").fontSize(8).fillColor("#317a5c")
    .text("AUTHORIZED PLATFORM SIGNATURE", width / 2 - 100, 458, {
      width: 200,
      align: "center",
      characterSpacing: 0.8,
    });

  document.circle(width - 91, height - 92, 35)
    .lineWidth(1.6).strokeColor("#1c7754").stroke();
  document.font("Helvetica-Bold").fontSize(8).fillColor("#1c7754")
    .text("SKILLHUB", width - 122, height - 101, { width: 62, align: "center" });
  document.font("Helvetica").fontSize(6).fillColor("#317a5c")
    .text("VERIFIED", width - 122, height - 88, { width: 62, align: "center" });

  document.font("Helvetica").fontSize(8).fillColor("#566b60")
    .text(`Certificate ID: ${certificate.certificateId}`, 48, height - 69, {
      width: width - 96,
      align: "center",
    });
  document.font("Helvetica").fontSize(7).fillColor("#317a5c")
    .text(`Verify this certificate: ${verificationUrl}`, 48, height - 54, {
      width: width - 96,
      align: "center",
      link: verificationUrl,
    });

  return document;
}

module.exports = { createCertificatePdf };