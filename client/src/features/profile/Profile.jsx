import { useState } from "react";
import { Check, Upload, UserRound, Star } from "lucide-react";
import api from "../../services/api";
import "./profile.css";

const EMPTY_PROFILE = {
  headline: "",
  bio: "",
  location: "",
  website: "",
  linkedin: "",
  avatarUrl: "",
  companyName: "",
  businessAddress: "",
  taxId: "",
  payoutDetails: {
    method: "",
    provider: "",
    accountHolder: "",
    accountNumber: "",
    routingNumber: "",
  },
};

const errorMessage = (error) => error.response?.data?.message || "Could not save your profile.";

export default function Profile({ user, onProfileUpdated }) {
  const [profile, setProfile] = useState({ ...EMPTY_PROFILE, ...user?.profile });
  const [name, setName] = useState(user?.name || "");
  const [university, setUniversity] = useState(user?.university || "");
  const [document, setDocument] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const setField = (field) => (event) => {
    setProfile((current) => ({ ...current, [field]: event.target.value }));
  };

  const setPayoutField = (field) => (event) => {
    setProfile((current) => ({
      ...current,
      payoutDetails: { ...current.payoutDetails, [field]: event.target.value },
    }));
  };

  const changeAvatar = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 650 * 1024) {
      setMessage("Choose a JPEG, PNG, or WebP image smaller than 650 KB.");
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setProfile((current) => ({ ...current, avatarUrl: String(reader.result) }));
    reader.onerror = () => setMessage("The selected image could not be read.");
    reader.readAsDataURL(file);
  };

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const { data } = await api.patch("/profile", {
        name,
        ...(user?.role === "student" ? { university } : {}),
        profile,
      });
      onProfileUpdated(data.user);
      setMessage("Profile saved.");
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const submitVerification = async (event) => {
    event.preventDefault();
    if (!document) return;
    setBusy(true);
    setMessage("");
    try {
      const formData = new FormData();
      formData.append("document", document);
      formData.append("documentType", user?.role === "student" ? "university_id" : "trade_license");
      const { data } = await api.post("/profile/verification", formData);
      onProfileUpdated({ ...user, verification: data.verification });
      setDocument(null);
      event.currentTarget.reset();
      setMessage("Verification document submitted for review.");
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page profile-page">
      <div className="page-heading">
        <div><p className="eyebrow">Account</p><h1>Your profile</h1></div>
      </div>
      <div className="profile-layout">
        <form className="profile-card" onSubmit={save}>
          <div className="profile-photo-row">
            {profile.avatarUrl
              ? <img className="profile-photo" src={profile.avatarUrl} alt="Profile" />
              : <span className="profile-photo profile-photo-empty"><UserRound size={28} /></span>}
            <label className="button secondary profile-photo-upload">
              <Upload size={15} /> Add profile photo
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={changeAvatar} />
            </label>
            {profile.avatarUrl && <button type="button" className="profile-remove-photo" onClick={() => setProfile((current) => ({ ...current, avatarUrl: "" }))}>Remove</button>}
            <span className="profile-hint">Optional · JPEG, PNG, or WebP · 650 KB max</span>
          </div>
          {user?.trustScore > 0 && user?.totalReviews > 0 && (
            <div className="profile-trust-score">
              <Star size={16} fill="currentColor" />
              <span>{user.trustScore.toFixed(1)}</span>
              <span>({user.totalReviews} review{user.totalReviews !== 1 ? "s" : ""})</span>
            </div>
          )}
          <div className="profile-form-grid">
            <label>Full name<input value={name} onChange={(event) => setName(event.target.value)} required /></label>
            <label>Email<input value={user?.email || ""} readOnly /></label>
            <label>Phone<input value={user?.phone || ""} readOnly placeholder="Verified with phone OTP" /></label>
            {user?.role === "student" && <label>University<input value={university} onChange={(event) => setUniversity(event.target.value)} /></label>}
            <label className="profile-full">Headline<input value={profile.headline} onChange={setField("headline")} maxLength={120} /></label>
            <label>Location<input value={profile.location} onChange={setField("location")} /></label>
            <label>Website<input type="url" value={profile.website} onChange={setField("website")} /></label>
            <label>LinkedIn<input value={profile.linkedin} onChange={setField("linkedin")} /></label>
            {user?.role === "employer" && <>
              <label>Business name<input value={profile.companyName} onChange={setField("companyName")} /></label>
              <label>Business tax ID / BIN<input value={profile.taxId} onChange={setField("taxId")} /></label>
              <label className="profile-full">Business address<textarea value={profile.businessAddress} onChange={setField("businessAddress")} rows="2" /></label>
            </>}
            {user?.role === "student" && <>
              <label>Tax ID / TIN (if applicable)<input value={profile.taxId} onChange={setField("taxId")} /></label>
              <section className="profile-payout-section profile-full">
                <h2>Payment details</h2>
                <p>These details are shared with an employer only for an active payment owed to you.</p>
                <div className="profile-form-grid">
                  <label>Payment method
                    <select
                      value={profile.payoutDetails?.method || ""}
                      onChange={(event) => {
                        const method = event.target.value;
                        setProfile((current) => ({
                          ...current,
                          payoutDetails: method
                            ? { ...current.payoutDetails, method }
                            : { method: "", provider: "", accountHolder: "", accountNumber: "", routingNumber: "" },
                        }));
                      }}
                    >
                      <option value="">Choose a method</option>
                      <option value="bank">Bank account</option>
                      <option value="mobile_wallet">Mobile wallet</option>
                    </select>
                  </label>
                  <label>{profile.payoutDetails?.method === "mobile_wallet" ? "Wallet provider" : "Bank / provider"}
                    <input value={profile.payoutDetails?.provider || ""} onChange={setPayoutField("provider")} maxLength={100} required={Boolean(profile.payoutDetails?.method)} />
                  </label>
                  <label>Account holder
                    <input value={profile.payoutDetails?.accountHolder || ""} onChange={setPayoutField("accountHolder")} maxLength={120} required={Boolean(profile.payoutDetails?.method)} />
                  </label>
                  <label>Account / wallet number
                    <input value={profile.payoutDetails?.accountNumber || ""} onChange={setPayoutField("accountNumber")} maxLength={120} required={Boolean(profile.payoutDetails?.method)} />
                  </label>
                  {profile.payoutDetails?.method === "bank" && <label>Routing number (optional)
                    <input value={profile.payoutDetails?.routingNumber || ""} onChange={setPayoutField("routingNumber")} maxLength={80} />
                  </label>}
                </div>
              </section>
            </>}
            <label className="profile-full">About<textarea value={profile.bio} onChange={setField("bio")} rows="5" maxLength={2000} /></label>
          </div>
          <div className="profile-save-row">
            <span role="status">{message}</span>
            <button type="submit" className="button primary" disabled={busy}>{busy ? "Saving..." : "Save profile"}</button>
          </div>
        </form>

        <section className="profile-card identity-card">
          <div>
            <p className="eyebrow">Identity verification</p>
            <h2>{user?.role === "student" ? "University ID" : "Trade license"}</h2>
            <p>Upload a document for manual review. Your document is private and is only accessible to administrators reviewing verification.</p>
          </div>
          <div className={`verification-status ${user?.verification?.status || "not_submitted"}`}>
            {user?.verification?.status === "verified" && <Check size={15} />}
            {(user?.verification?.status || "not_submitted").replaceAll("_", " ")}
          </div>
          {user?.verification?.status !== "verified" && (
            <form onSubmit={submitVerification}>
              <label className="identity-file">Choose PDF, JPEG, or PNG (up to 5 MB)
                <input type="file" accept="application/pdf,image/jpeg,image/png" onChange={(event) => setDocument(event.target.files?.[0] || null)} required />
              </label>
              <button className="button secondary" type="submit" disabled={!document || busy}>Submit for review</button>
            </form>
          )}
          {user?.verification?.status === "rejected" && <p className="profile-hint">Please update the document and submit it again.</p>}
        </section>
      </div>
    </div>
  );
}
