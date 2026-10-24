const crypto = require("crypto");
const fs = require("fs");
const multer = require("multer");
const path = require("path");

const uploadDirectory = path.join(__dirname, "../uploads/chat");
fs.mkdirSync(uploadDirectory, { recursive: true });

const allowedTypes = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/gif": ".gif",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
  "text/plain": ".txt",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    ".docx",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "audio/mpeg": ".mp3",
  "audio/mp4": ".m4a",
  "audio/wav": ".wav",
};

const storage = multer.diskStorage({
  destination: uploadDirectory,
  filename: (req, file, callback) => {
    callback(null, `${crypto.randomUUID()}${allowedTypes[file.mimetype]}`);
  },
});

const upload = multer({
  storage,
  fileFilter: (req, file, callback) => {
    if (!allowedTypes[file.mimetype]) {
      callback(
        new Error("Choose an image, PDF, text, Word, audio, or video file."),
      );
      return;
    }

    callback(null, true);
  },
  limits: {
    fileSize: 20 * 1024 * 1024,
    files: 1,
  },
});

module.exports = upload;
