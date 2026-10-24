import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";

const API_URL = "http://localhost:5000";

function Editprofile({ mode }) {
  const navigate = useNavigate();
  const editing = mode === "edit";
  const [profile, setProfile] = useState(null);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [profilePictureFile, setProfilePictureFile] = useState(null);
  const [profilePicturePreview, setProfilePicturePreview] = useState("");
  const profilePictureInput = useRef(null);
  const [skillsToTeach, setSkillsToTeach] = useState("");
  const [skillsToLearn, setSkillsToLearn] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingRatings, setLoadingRatings] = useState(false);
  const [receivedRatings, setReceivedRatings] = useState([]);
  const [ratingsError, setRatingsError] = useState("");
  const [ratingSummary, setRatingSummary] = useState({
    averageRating: 0,
    totalRatings: 0,
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const token = localStorage.getItem("token");

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = localStorage.getItem("token");

        if (!token) {
          setMessage("Please log in again.");
          setLoading(false);
          return;
        }

        const response = await axios.get(`${API_URL}/api/users/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        console.log("Profile API response:", response.data);

        const user = response.data.user || response.data;

        setProfile(user);
        setName(user.name || "");
        setBio(user.bio || "");
        setSkillsToTeach((user.skillsToTeach || []).join(", "));
        setSkillsToLearn((user.skillsToLearn || []).join(", "));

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

  useEffect(() => {
    if (editing) return undefined;

    let isCurrent = true;
    const fetchRatings = async () => {
      setLoadingRatings(true);
      setRatingsError("");
      try {
        const response = await axios.get(`${API_URL}/api/ratings/received`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (isCurrent) {
          setReceivedRatings(response.data.ratings || []);
          setRatingSummary({
            averageRating: response.data.averageRating || 0,
            totalRatings: response.data.totalRatings || 0,
          });
        }
      } catch (error) {
        console.error("Loading received ratings failed:", error);
        if (isCurrent) setRatingsError("Could not load profile ratings.");
      } finally {
        if (isCurrent) setLoadingRatings(false);
      }
    };

    fetchRatings();
    return () => {
      isCurrent = false;
    };
  }, [editing, token]);

  const handlePictureChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setMessage("Please choose an image file.");
      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage("Please choose an image smaller than 5 MB.");
      e.target.value = "";
      return;
    }

    if (profilePicturePreview.startsWith("blob:")) {
      URL.revokeObjectURL(profilePicturePreview);
    }
    setProfilePictureFile(file);
    setProfilePicturePreview(URL.createObjectURL(file));
    setMessage("");
  };

  const clearPictureSelection = () => {
    if (profilePicturePreview.startsWith("blob:")) {
      URL.revokeObjectURL(profilePicturePreview);
    }
    setProfilePictureFile(null);
    setProfilePicturePreview("");
    if (profilePictureInput.current) {
      profilePictureInput.current.value = "";
    }
  };

  const handleRemovePicture = async () => {
    if (!profile.profileImage) {
      clearPictureSelection();
      setMessage("Selected profile picture removed.");
      return;
    }

    setSaving(true);
    setMessage("");
    try {
      const token = localStorage.getItem("token");
      const response = await axios.delete(`${API_URL}/api/users/profile-picture`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const updatedUser = response.data.user;
      setProfile(updatedUser);
      localStorage.setItem("user", JSON.stringify(updatedUser));
      clearPictureSelection();
      setMessage(
        response.data.warning
          ? `${response.data.message} ${response.data.warning}`
          : response.data.message,
      );
    } catch (error) {
      console.error("Removing profile picture failed:", error);
      setMessage(
        error.response?.data?.message ||
          "Could not remove your profile picture. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage("");

    try {
      // Save name and bio
      const profileResponse = await axios.put(
        `${API_URL}/api/users/me`,
        { name, bio },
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

      // Upload a new profile picture if selected
      let uploadedUser = profileResponse.data.user;

      if (profilePictureFile) {
        const formData = new FormData();
        formData.append("profilePicture", profilePictureFile);

        const pictureResponse = await axios.put(
          `${API_URL}/api/users/profile-picture`,
          formData,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );

        uploadedUser = pictureResponse.data.user;
      }

      const updatedUser = {
        ...uploadedUser,
        skillsToTeach: skillsResponse.data.user.skillsToTeach,
        skillsToLearn: skillsResponse.data.user.skillsToLearn,
      };

      setProfile(updatedUser);
      setName(updatedUser.name || "");
      setBio(updatedUser.bio || "");
      setSkillsToTeach((updatedUser.skillsToTeach || []).join(", "));
      setSkillsToLearn((updatedUser.skillsToLearn || []).join(", "));

      localStorage.setItem("user", JSON.stringify(updatedUser));

      setProfilePictureFile(null);
      if (profilePicturePreview.startsWith("blob:")) {
        URL.revokeObjectURL(profilePicturePreview);
      }
      setProfilePicturePreview("");
      if (profilePictureInput.current) {
        profilePictureInput.current.value = "";
      }
      navigate("/", { replace: true });
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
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

  const cancelEditing = () => {
    setName(profile.name || "");
    setBio(profile.bio || "");
    setSkillsToTeach((profile.skillsToTeach || []).join(", "));
    setSkillsToLearn((profile.skillsToLearn || []).join(", "));
    clearPictureSelection();
    setMessage("");
    navigate("/profile");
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

  const avatarSrc = profilePicturePreview
    ? profilePicturePreview
    : profile.profileImage
      ? profile.profileImage.startsWith("http")
        ? profile.profileImage
        : `${API_URL}${profile.profileImage}`
      : "";

  return (
    <main className="edit-profile-page">
      <section className={`profile-card ${editing ? "profile-editor-card" : "profile-view-card"}`}>
        {editing && (
          <div className="profile-editor-heading">
            <p className="edit-profile-eyebrow">YOUR ACCOUNT</p>
            <h1>Edit your profile</h1>
            <p>Update your details and the skills you want to exchange.</p>
          </div>
        )}

        <div className="profile-top">
          {/* Single profile picture */}
          <div className="profile-avatar-wrapper">
            {avatarSrc ? (
              <img className="profile-avatar" src={avatarSrc} alt="Profile" />
            ) : (
              <div className="profile-avatar profile-avatar-placeholder">
                {(profile.name || "U").charAt(0).toUpperCase()}
              </div>
            )}

            {editing && (
              <>
                <input
                  id="profilePicture"
                  className="profile-picture-input"
                  type="file"
                  accept="image/*"
                  ref={profilePictureInput}
                  onChange={handlePictureChange}
                />

                <label
                  htmlFor="profilePicture"
                  className="profile-picture-edit-icon"
                  title="Change profile picture"
                  aria-label="Change profile picture"
                >
                  ✎
                </label>
                {(profile.profileImage || profilePictureFile) && (
                  <button
                    type="button"
                    className="profile-picture-remove-button"
                    title="Remove profile picture"
                    aria-label="Remove profile picture"
                    onClick={handleRemovePicture}
                    disabled={saving}
                  >
                    ×
                  </button>
                )}
              </>
            )}
          </div>

          <div className="profile-title">
            <p className="edit-profile-eyebrow">
              {editing ? "PROFILE DETAILS" : "SKILLHUB MEMBER"}
            </p>
            <h1>{profile.name}</h1>
            <p>{profile.email}</p>
          </div>
        </div>

        {!editing && (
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

            <section className="profile-ratings" aria-labelledby="profile-ratings-title">
              <div className="profile-ratings-heading">
                <div>
                  <span>COMMUNITY FEEDBACK</span>
                  <h2 id="profile-ratings-title">Ratings &amp; reviews</h2>
                </div>
                {ratingSummary.totalRatings > 0 && (
                  <p className="profile-rating-average">
                    <strong>★ {ratingSummary.averageRating.toFixed(1)}</strong>
                    <span>{ratingSummary.totalRatings} ratings</span>
                  </p>
                )}
              </div>

              {loadingRatings ? (
                <p className="profile-ratings-empty">Loading reviews...</p>
              ) : ratingsError ? (
                <p className="profile-ratings-error" role="alert">
                  {ratingsError}
                </p>
              ) : receivedRatings.length ? (
                <div className="profile-review-list">
                  {receivedRatings.map((item) => (
                    <article className="profile-review" key={item._id}>
                      <div className="profile-review-heading">
                        <strong>{item.ratedBy?.name || "SkillHub member"}</strong>
                        <span aria-label={`${item.rating} out of 5 stars`}>
                          {"★".repeat(item.rating)}
                          <span className="profile-review-empty-stars">
                            {"★".repeat(5 - item.rating)}
                          </span>
                        </span>
                      </div>
                      {item.review && <p>{item.review}</p>}
                      <time dateTime={item.createdAt}>
                        {new Date(item.createdAt).toLocaleDateString()}
                      </time>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="profile-ratings-empty">
                  No ratings yet. Feedback from completed sessions will appear here.
                </p>
              )}
            </section>
          </div>
        )}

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
                onClick={cancelEditing}
                disabled={saving}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {!editing && (
          <Link className="edit-profile-button" to="/edit-profile">
            Edit Profile
          </Link>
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
