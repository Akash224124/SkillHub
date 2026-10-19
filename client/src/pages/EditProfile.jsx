import { useEffect, useState } from "react";
import axios from "axios";

const API_URL = "http://10.116.157.62:5000";

function Editprofile() {
  const [profile, setProfile] = useState(null);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [editing, setEditing] = useState(false);
  const [skillsToTeach, setSkillsToTeach] = useState("");
  const [skillsToLearn, setSkillsToLearn] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const token = localStorage.getItem("token");

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const response = await axios.get(`${API_URL}/api/users/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        const user = response.data.user;
        setProfile(user);
        setName(user.name || "");
        setBio(user.bio || "");
        setSkillsToTeach((user.skillsToTeach || []).join(", "));
        setSkillsToLearn((user.skillsToLearn || []).join(", "));
      } catch (error) {
        console.error("Loading profile failed:", error);
        setMessage("Could not load your profile.");
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [token]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage("");

    try {
      // Save name and bio
      const profileResponse = await axios.put(
        `${API_URL}/api/users/me`,
        {
          name,
          bio,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      // Save teaching and learning skills
      const skillsResponse = await axios.put(
        `${API_URL}/api/users/skills`,
        {
          skillsToTeach: skillsToTeach
            .split(",")
            .map((skill) => skill.trim())
            .filter(Boolean),
          skillsToLearn: skillsToLearn
            .split(",")
            .map((skill) => skill.trim())
            .filter(Boolean),
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const updatedUser = {
        ...profileResponse.data.user,
        skillsToTeach: skillsResponse.data.user.skillsToTeach,
        skillsToLearn: skillsResponse.data.user.skillsToLearn,
      };

      setProfile(updatedUser);
      setName(updatedUser.name || "");
      setBio(updatedUser.bio || "");
      localStorage.setItem("user", JSON.stringify(updatedUser));

      setEditing(false);
      setMessage("Profile updated successfully! ✅");
    } catch (error) {
      console.error("Saving profile failed:", error);
      setMessage(
        error.response?.data?.message ||
          "Could not save your changes. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <main className="edit-profile-page">Loading profile...</main>;
  }

  if (!profile) {
    return (
      <main className="edit-profile-page">
        <p>{message || "Profile could not be loaded."}</p>
      </main>
    );
  }

  return (
    <main className="edit-profile-page">
      <section className="profile-card">
        <div className="profile-top">
          {profile.profileImage ? (
            <img
              className="profile-avatar"
              src={profile.profileImage}
              alt="Profile"
            />
          ) : (
            <div className="profile-avatar profile-avatar-placeholder">
              {(profile.name || "U").charAt(0).toUpperCase()}
            </div>
          )}

          <div className="profile-title">
            <p className="edit-profile-eyebrow">SKILLHUB MEMBER</p>
            <h1>{profile.name}</h1>
            <p>{profile.email}</p>
          </div>
        </div>

        <div className="profile-details">
          <div className="profile-detail">
            <span>About me</span>
            <p>{profile.bio || "No bio added yet."}</p>
          </div>

          <div className="profile-detail">
            <span>Skills I teach</span>
            <p>
              {profile.skillsToTeach?.length
                ? profile.skillsToTeach.join(", ")
                : "No teaching skills added yet."}
            </p>
          </div>

          <div className="profile-detail">
            <span>Skills I want to learn</span>
            <p>
              {profile.skillsToLearn?.length
                ? profile.skillsToLearn.join(", ")
                : "No learning skills added yet."}
            </p>
          </div>
        </div>

        {editing && (
          <form className="edit-profile-form" onSubmit={handleSave}>
            <label htmlFor="profileName">Name</label>
            <input
              id="profileName"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />

            <label htmlFor="profileBio">About me</label>
            <textarea
              id="profileBio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={4}
              placeholder="Tell us a little about yourself"
            />
            <label htmlFor="skillsToTeach">Skills I teach</label>
            <input
              id="skillsToTeach"
              value={skillsToTeach}
              onChange={(e) => setSkillsToTeach(e.target.value)}
              placeholder="React, JavaScript"
            />

            <label htmlFor="skillsToLearn">Skills I want to learn</label>
            <input
              id="skillsToLearn"
              value={skillsToLearn}
              onChange={(e) => setSkillsToLearn(e.target.value)}
              placeholder="Python, UI Design"
            />

            <small>Separate skills with commas.</small>

            <div className="profile-actions">
              <button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Changes"}
              </button>
              <button
                type="button"
                className="cancel-button"
                onClick={() => {
                  setSkillsToTeach((profile.skillsToTeach || []).join(", "));
                  setSkillsToLearn((profile.skillsToLearn || []).join(", "));
                  setName(profile.name || "");
                  setBio(profile.bio || "");
                  setEditing(false);
                  setMessage("");
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {!editing && (
          <button
            className="edit-profile-button"
            onClick={() => {
              setEditing(true);
              setMessage("");
            }}
          >
            Edit Profile
          </button>
        )}

        {message && (
          <p className="edit-profile-message" role="status">
            {message}
          </p>
        )}
      </section>
    </main>
  );
}

export default Editprofile;
