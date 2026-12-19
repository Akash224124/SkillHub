import { useEffect, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";

const API_URL = "http://localhost:5000";

function formatDate(value) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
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

function CertificatePreview({ certificate, onClose, onDownload }) {
  const verificationUrl = `${window.location.origin}/verify/${certificate.certificateId}`;

  return (
    <div className="certificate-modal-backdrop" onMouseDown={onClose}>
      <section
        className="certificate-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="certificate-preview-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="certificate-modal-actions">
          <button type="button" className="certificate-secondary-button" onClick={onClose}>
            Close
          </button>
          <button type="button" className="certificate-primary-button" onClick={() => onDownload(certificate)}>
            Download PDF
          </button>
        </div>
        <article className="certificate-paper">
          <img src="/image/skillhub-logo.png" alt="SkillHub logo" />
          <p className="certificate-paper-brand">SKILLHUB / LEARN TOGETHER</p>
          <h2 id="certificate-preview-title">Certificate of Achievement</h2>
          <p className="certificate-paper-intro">This certificate is proudly presented to</p>
          <h3>{certificate.learnerName}</h3>
          <p className="certificate-paper-intro">for successfully completing the learning journey in</p>
          <strong className="certificate-paper-skill">{certificate.skillName}</strong>
          <div className="certificate-paper-details">
            <span>Instructor<strong>{certificate.instructorName}</strong></span>
            <span>Completed<strong>{formatDate(certificate.completionDate)}</strong></span>
            <span>Duration<strong>{formatDuration(certificate.durationSeconds)}</strong></span>
            <span>Issued<strong>{formatDate(certificate.issuedAt)}</strong></span>
          </div>
          <div className="certificate-paper-signature">
            <span>SkillHub Learning Office</span>
            <small>AUTHORIZED PLATFORM SIGNATURE</small>
          </div>
          <p className="certificate-paper-id">Certificate ID: {certificate.certificateId}</p>
          <a href={verificationUrl} target="_blank" rel="noreferrer">
            Verify this certificate
          </a>
          <span className="certificate-paper-seal" aria-label="Verified by SkillHub">
            SKILLHUB<br />VERIFIED
          </span>
        </article>
      </section>
    </div>
  );
}

function Certificates() {
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [downloadingId, setDownloadingId] = useState("");
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const token = localStorage.getItem("token");
    const headers = { Authorization: `Bearer ${token}` };
    axios.get(`${API_URL}/api/certificates`, { headers, signal: controller.signal })
      .then((certificateResponse) => {
        setCertificates(certificateResponse.data.certificates || []);
      })
      .catch((error) => {
        if (error.code === "ERR_CANCELED") return;
        console.error("Certificates load failed:", error);
        setLoadError(error.response?.data?.message || "Could not load certificates.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const downloadCertificate = async (certificate) => {
    setDownloadingId(certificate._id);
    setActionError("");
    try {
      const token = localStorage.getItem("token");
      const response = await axios.get(
        `${API_URL}/api/certificates/${certificate._id}/pdf`,
        { headers: { Authorization: `Bearer ${token}` }, responseType: "blob" },
      );
      const url = URL.createObjectURL(response.data);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${certificate.certificateId}.pdf`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Certificate download failed:", error);
      setActionError(error.response?.data?.message || "Could not download this certificate.");
    } finally {
      setDownloadingId("");
    }
  };

  return (
    <main className="certificates-page">
      <header className="certificates-header">
        <div>
          <p className="certificate-eyebrow">YOUR ACHIEVEMENTS</p>
          <h1>My Certificates</h1>
          <p>Verified records of the skills you have learned with SkillHub.</p>
        </div>
        <img src="/image/skillhub-logo.png" alt="SkillHub logo" />
      </header>

      {actionError && <p className="certificate-alert certificate-alert-error" role="alert">{actionError}</p>}

      <section className="certificate-section" aria-labelledby="earned-title">
        <div className="certificate-section-heading">
          <div>
            <p className="certificate-eyebrow">YOUR RECORD</p>
            <h2 id="earned-title">Earned certificates</h2>
          </div>
        </div>
        {loading ? (
          <p className="certificate-state" role="status">Loading certificates…</p>
        ) : certificates.length === 0 ? (
          <div className="certificate-state">
            <h3>Your certificate shelf is waiting</h3>
            <p>Certificates you earn will appear here with a downloadable PDF and public verification link.</p>
          </div>
        ) : (
          <div className="certificate-grid">
            {certificates.map((certificate) => (
              <article className="certificate-card" key={certificate._id}>
                <div className="certificate-card-mark" aria-hidden="true">SH</div>
                <div className="certificate-card-copy">
                  <p className="certificate-eyebrow">CERTIFICATE OF ACHIEVEMENT</p>
                  <h3>{certificate.skillName}</h3>
                  <p>Instructor: {certificate.instructorName}</p>
                  <p>Session duration: {formatDuration(certificate.durationSeconds)}</p>
                  <p>Issued {formatDate(certificate.issuedAt)}</p>
                  <p className="certificate-id">{certificate.certificateId}</p>
                </div>
                <div className="certificate-card-actions">
                  <button type="button" onClick={() => setPreview(certificate)}>Preview</button>
                  <button
                    type="button"
                    onClick={() => downloadCertificate(certificate)}
                    disabled={Boolean(downloadingId)}
                  >
                    {downloadingId === certificate._id ? "Preparing…" : "Download PDF"}
                  </button>
                  <Link to={`/verify/${certificate.certificateId}`} target="_blank" rel="noreferrer">
                    Verify
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {preview && (
        <CertificatePreview
          certificate={preview}
          onClose={() => setPreview(null)}
          onDownload={downloadCertificate}
        />
      )}
    </main>
  );
}

export default Certificates;