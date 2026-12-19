const express = require("express");
const protect = require("../middleware/authMiddleware");
const {
  listCertificates,
  listEligibleJourneys,
  issueCertificate,
  downloadCertificate,
  verifyCertificate,
} = require("../controllers/certificateController");

const router = express.Router();

router.get("/verify/:certificateId", verifyCertificate);
router.use(protect);
router.get("/", listCertificates);
router.get("/eligible", listEligibleJourneys);
router.post("/", issueCertificate);
router.get("/:id/pdf", downloadCertificate);

module.exports = router;