import { useEffect, useState } from "react";
import axios from "axios";
import { Link, useParams } from "react-router-dom";

const API_URL = "http://localhost:5000";

function formatDate(value) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : new Intl.DateTimeFormat(undefined, {
        dateStyle: "long",
        timeZone: "UTC",
      }).format(date);
}

function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return "Not recorded";
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  if (minutes === 0) return `${remainingSeconds} sec`;
  return remainingSeconds
    ? `${minutes} min ${remainingSeconds} sec`
    : `${minutes} min`;
}

function VerifyCertificate() {
  const { certificateId = "" } = useParams();
  const [certificate, setCertificate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    axios.get(
      `${API_URL}/api/certificates/verify/${encodeURIComponent(certificateId)}`,
      { signal: controller.signal },
    )
      .then((response) => setCertificate(response.data))
      .catch((requestError) => {
        if (requestError.code === "ERR_CANCELED") return;
        setError("Verification is temporarily unavailable. Please try again later.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [certificateId]);

  return (
    <main className="certificate-verify-page">
      <section className="certificate-verify-panel" aria-live="polite">
        <img src="/image/skillhub-logo.png" alt="SkillHub logo" />
        <p className="certificate-eyebrow">PUBLIC RECORD CHECK</p>
        <h1>Certificate verification</h1>

        {loading ? (
          <p className="certificate-state" role="status">Checking certificate…</p>
        ) : error ? (
          <p className="certificate-alert certificate-alert-error" role="alert">{error}</p>
        ) : !certificate?.valid ? (
          <div className="certificate-verification-status invalid">
            <span aria-hidden="true">×</span>
            <strong>Invalid certificate</strong>
            <p>This certificate ID could not be verified.</p>
          </div>
        ) : (
          <>
            <div className="certificate-verification-status valid">
              <span aria-hidden="true">✓</span>
              <strong>Valid SkillHub certificate</strong>
              <p>This achievement is recorded in SkillHub’s certificate registry.</p>
            </div>
            <dl className="certificate-verification-details">
              <div><dt>Learner</dt><dd>{certificate.learnerName}</dd></div>
              <div><dt>Skill</dt><dd>{certificate.skillName}</dd></div>
              <div><dt>Instructor</dt><dd>{certificate.instructorName}</dd></div>
              <div><dt>Session duration</dt><dd>{formatDuration(certificate.durationSeconds)}</dd></div>
              <div><dt>Completed</dt><dd>{formatDate(certificate.completionDate)}</dd></div>
              <div><dt>Issued</dt><dd>{formatDate(certificate.issuedAt)}</dd></div>
              <div><dt>Certificate ID</dt><dd className="certificate-id">{certificate.certificateId}</dd></div>
            </dl>
          </>
        )}

        <Link className="certificate-verify-home" to="/">Return to SkillHub</Link>
      </section>
    </main>
  );
}

export default VerifyCertificate;