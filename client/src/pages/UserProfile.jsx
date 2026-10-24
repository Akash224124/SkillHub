import { useEffect, useState } from "react";
import axios from "axios";
import { Link, useParams } from "react-router-dom";

const API_URL = "http://localhost:5000";

function UserProfile() {
  const { userId } = useParams();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const loadProfile = async () => {
      setLoading(true);
      setError("");
      try {
        const token = localStorage.getItem("token");
        const response = await axios.get(`${API_URL}/api/users/${userId}/profile`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        setProfile(response.data.user);
      } catch (loadError) {
        if (loadError.code === "ERR_CANCELED") return;
        console.error("Public profile load failed:", loadError);
        setError(loadError.response?.data?.message || "Could not load this profile.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    loadProfile();
    return () => controller.abort();
  }, [userId]);

  if (loading) {
    return (
      <main className="matched-profile-page">
        <div className="match-state" role="status">Loading profile…</div>
      </main>
    );
  }

  if (error || !profile) {
    return (
      <main className="matched-profile-page">
        <div className="match-state" role="alert">
          <h1>Profile unavailable</h1>
          <p>{error || "This profile could not be found."}</p>
          <Link to="/smart-matches" className="match-secondary-button">Back to matches</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="matched-profile-page">
      <Link to="/smart-matches" className="match-back-link">← Back to Smart Matches</Link>
      <article className="matched-profile-card">
        <div className="matched-profile-heading">
          <div className="matched-profile-avatar">
            {typeof profile.profileImage === "string" && profile.profileImage ? (
              <img
                src={profile.profileImage.startsWith("http")
                  ? profile.profileImage
                  : `${API_URL}${profile.profileImage}`}
                alt=""
              />
            ) : (
              profile.name?.charAt(0)?.toUpperCase() || "S"
            )}
          </div>
          <div>
            <p className="match-eyebrow">SKILLHUB COMMUNITY</p>
            <h1>{profile.name}</h1>
            <p>{profile.bio || "A SkillHub member ready to learn and share."}</p>
          </div>
        </div>

        <div className="matched-profile-rating">
          {profile.ratingCount > 0
            ? `★ ${Number(profile.ratingAverage).toFixed(1)} · ${profile.ratingCount} ${profile.ratingCount === 1 ? "rating" : "ratings"}`
            : "No ratings yet"}
        </div>

        <section className="matched-profile-skills">
          <div>
            <h2>Skills I can teach</h2>
            {profile.skillsToTeach?.length ? (
              <ul>{profile.skillsToTeach.filter((skill) => typeof skill === "string" && skill.trim()).map((skill, index) => <li key={`${skill}-${index}`}>{skill.trim()}</li>)}</ul>
            ) : <p>No teaching skills listed yet.</p>}
          </div>
          <div>
            <h2>Skills I want to learn</h2>
            {profile.skillsToLearn?.length ? (
              <ul>{profile.skillsToLearn.filter((skill) => typeof skill === "string" && skill.trim()).map((skill, index) => <li key={`${skill}-${index}`}>{skill.trim()}</li>)}</ul>
            ) : <p>No learning skills listed yet.</p>}
          </div>
        </section>
      </article>
    </main>
  );
}

export default UserProfile;
