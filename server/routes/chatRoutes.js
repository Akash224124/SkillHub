const express = require("express");
const {
  sendMessage,
  sendAttachment,
  getMessages,
} = require("../controllers/chatController");
const protect = require("../middleware/authMiddleware");
const uploadChatAttachment = require("../middleware/chatUploadMiddleware");

const router = express.Router();

router.post("/send", sendMessage);
router.post(
  "/attachment",
  protect,
  (req, res, next) => {
    uploadChatAttachment.single("attachment")(req, res, (error) => {
      if (error) {
        const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
        return res.status(status).json({ message: error.message });
      }

      return next();
    });
  },
  sendAttachment,
);
router.get("/", getMessages);

module.exports = router;