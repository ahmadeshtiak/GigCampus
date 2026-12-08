
import React, { useEffect, useState } from "react";
import api from "./services/api"; // Imports the existing Axios API configuration which automatically attaches the logged-in user's JWT authentication token to requests [by -23101024]

const emptyForm = {
  name: "",
  keywords: "",
  skills: "",
  jobTypes: "",
  workModes: "",
  experienceLevels: "",
  minStipend: 0,
  location: "",
  emailAlertsEnabled: true,
};

function SavedSearches() {
  const [searches, setSearches] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Load saved searches belonging to the currently authenticated user through JWT authentication [by -23101024]
  const fetchSearches = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/saved-searches");

      setSearches(response.data.savedSearches || []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load searches."
      );
    } finally {
      setLoading(false);
    }
  };

  // Automatically loads the authenticated user's saved searches when the component first appears [by -23101024]
  useEffect(() => {
    fetchSearches();
  }, []);

  // Handles changes made to the saved search form inputs [by -23101024]
  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  // Converts comma-separated text inputs into arrays before saving them to MongoDB [by -23101024]
  const toArray = (value) =>
    value.split(",").map((item) => item.trim()).filter(Boolean);

  // Creates a new saved search or updates an existing saved search using the authenticated user's JWT token [by -23101024]
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.name.trim()) {
      setError("Please enter a search name.");
      return;
    }

    const payload = {
      name: form.name.trim(),
      criteria: {
        keywords: form.keywords,
        skills: toArray(form.skills),
        jobTypes: toArray(form.jobTypes),
        workModes: toArray(form.workModes),
        experienceLevels: toArray(form.experienceLevels),
        minStipend: Number(form.minStipend) || 0,
        location: form.location,
      },
      emailAlertsEnabled: form.emailAlertsEnabled,
    };

    try {
      setSaving(true);
      setError("");
      setMessage("");

      // Sends an update request if editing an existing search, otherwise creates a new search [by -23101024]
      const response = editingId
        ? await api.put(`/saved-searches/${editingId}`, payload)
        : await api.post("/saved-searches", payload);

      setMessage(
        editingId
          ? "Saved search updated successfully!"
          : "Saved search created successfully!"
      );

      setForm(emptyForm);
      setEditingId(null);

      // Refreshes the saved search list after successfully creating or updating a search [by -23101024]
      await fetchSearches();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to save search."
      );
    } finally {
      setSaving(false);
    }
  };

  // Loads the selected saved search information into the form for editing [by -23101024]
  const handleEdit = (search) => {
    const criteria = search.criteria || {};

    setForm({
      name: search.name || "",
      keywords: criteria.keywords || "",
      skills: (criteria.skills || []).join(", "),
      jobTypes: (criteria.jobTypes || []).join(", "),
      workModes: (criteria.workModes || []).join(", "),
      experienceLevels: (criteria.experienceLevels || []).join(", "),
      minStipend: criteria.minStipend || 0,
      location: criteria.location || "",
      emailAlertsEnabled: search.emailAlertsEnabled,
    });

    setEditingId(search._id);
    setError("");
    setMessage("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Deletes a selected saved search belonging to the currently authenticated user [by -23101024]
  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this search?")) {
      return;
    }

    try {
      setError("");
      setMessage("");

      // Sends an authenticated DELETE request to remove the selected saved search from MongoDB [by -23101024]
      await api.delete(`/saved-searches/${id}`);

      setMessage("Saved search deleted successfully!");

      if (editingId === id) {
        setEditingId(null);
        setForm(emptyForm);
      }

      // Refreshes the saved search list after successfully deleting a search [by -23101024]
      await fetchSearches();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to delete search."
      );
    }
  };

  // Cancels the current editing operation and resets the form to its original empty state [by -23101024]
  const handleCancel = () => {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setMessage("");
  };

  const styles = {
    page: {
      maxWidth: "1000px",
      margin: "40px auto",
      padding: "24px",
      fontFamily: "Arial, sans-serif",
      color: "#243047",
    },
    heading: {
      fontSize: "30px",
      marginBottom: "8px",
    },
    subtitle: {
      color: "#64748b",
      marginBottom: "28px",
    },
    card: {
      background: "#ffffff",
      border: "1px solid #e2e8f0",
      borderRadius: "12px",
      padding: "24px",
      marginBottom: "24px",
    },
    input: {
      width: "100%",
      padding: "11px",
      marginTop: "7px",
      marginBottom: "16px",
      border: "1px solid #cbd5e1",
      borderRadius: "7px",
      boxSizing: "border-box",
      fontSize: "14px",
    },
    label: {
      fontWeight: "600",
      fontSize: "14px",
    },
    button: {
      padding: "11px 18px",
      border: "none",
      borderRadius: "7px",
      cursor: "pointer",
      fontWeight: "600",
      marginRight: "8px",
    },
  };

  return (
    <div style={styles.page}>
      <h1 style={styles.heading}>My Saved Searches</h1>

      <p style={styles.subtitle}>
        Save your job preferences and receive email notifications
        when matching opportunities become available.
      </p>

      {/* Displays error messages when a saved search operation fails [by -23101024] */}
      {error && (
        <div
          style={{
            background: "#fee2e2",
            color: "#991b1b",
            padding: "12px",
            borderRadius: "7px",
            marginBottom: "16px",
          }}
        >
          {error}
        </div>
      )}

      {/* Displays success messages after completing a saved search operation [by -23101024] */}
      {message && (
        <div
          style={{
            background: "#dcfce7",
            color: "#166534",
            padding: "12px",
            borderRadius: "7px",
            marginBottom: "16px",
          }}
        >
          {message}
        </div>
      )}

      {/* Form used to create a new saved search or edit an existing one [by -23101024] */}
      <div style={styles.card}>
        <h2>{editingId ? "Edit Saved Search" : "Create New Search"}</h2>

        <form onSubmit={handleSubmit}>
          <label style={styles.label}>Search Name *</label>
          <input
            style={styles.input}
            name="name"
            value={form.name}
            onChange={handleChange}
            placeholder="e.g. React Developer Jobs"
            required
          />

          <label style={styles.label}>Keywords</label>
          <input
            style={styles.input}
            name="keywords"
            value={form.keywords}
            onChange={handleChange}
            placeholder="e.g. React Developer"
          />

          <label style={styles.label}>Skills (comma separated)</label>
          <input
            style={styles.input}
            name="skills"
            value={form.skills}
            onChange={handleChange}
            placeholder="React, JavaScript, Node.js"
          />

          <label style={styles.label}>Job Types (comma separated)</label>
          <input
            style={styles.input}
            name="jobTypes"
            value={form.jobTypes}
            onChange={handleChange}
            placeholder="Internship, Part-time, Full-time"
          />

          <label style={styles.label}>Work Modes (comma separated)</label>
          <input
            style={styles.input}
            name="workModes"
            value={form.workModes}
            onChange={handleChange}
            placeholder="Remote, Hybrid, On-site"
          />

          <label style={styles.label}>
            Experience Levels (comma separated)
          </label>
          <input
            style={styles.input}
            name="experienceLevels"
            value={form.experienceLevels}
            onChange={handleChange}
            placeholder="Entry-level, Internship"
          />

          <label style={styles.label}>Minimum Stipend</label>
          <input
            style={styles.input}
            type="number"
            min="0"
            name="minStipend"
            value={form.minStipend}
            onChange={handleChange}
          />

          <label style={styles.label}>Location</label>
          <input
            style={styles.input}
            name="location"
            value={form.location}
            onChange={handleChange}
            placeholder="e.g. Dhaka"
          />

          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "9px",
              marginBottom: "20px",
            }}
          >
            <input
              type="checkbox"
              name="emailAlertsEnabled"
              checked={form.emailAlertsEnabled}
              onChange={handleChange}
            />
            Enable email notifications
          </label>

          <button
            type="submit"
            disabled={saving}
            style={{
              ...styles.button,
              background: "#2563eb",
              color: "white",
            }}
          >
            {saving
              ? "Saving..."
              : editingId
                ? "Update Search"
                : "Save Search"}
          </button>

          {editingId && (
            <button
              type="button"
              onClick={handleCancel}
              style={{
                ...styles.button,
                background: "#e2e8f0",
                color: "#334155",
              }}
            >
              Cancel
            </button>
          )}
        </form>
      </div>

      {/* Displays all saved searches belonging to the currently authenticated student [by -23101024] */}
      <div style={styles.card}>
        <h2>Your Saved Searches ({searches.length})</h2>

        {loading ? (
          <p>Loading saved searches...</p>
        ) : searches.length === 0 ? (
          <p style={{ color: "#64748b" }}>
            You haven't saved any searches yet.
          </p>
        ) : (
          searches.map((search) => (
            <div
              key={search._id}
              style={{
                border: "1px solid #e2e8f0",
                borderRadius: "9px",
                padding: "18px",
                marginBottom: "14px",
              }}
            >
              <h3 style={{ marginTop: 0 }}>{search.name}</h3>

              <p>
                <strong>Keywords:</strong>{" "}
                {search.criteria?.keywords || "Not specified"}
              </p>

              <p>
                <strong>Skills:</strong>{" "}
                {(search.criteria?.skills || []).join(", ") || "None"}
              </p>

              <p>
                <strong>Job Types:</strong>{" "}
                {(search.criteria?.jobTypes || []).join(", ") || "Any"}
              </p>

              <p>
                <strong>Work Modes:</strong>{" "}
                {(search.criteria?.workModes || []).join(", ") || "Any"}
              </p>

              <p>
                <strong>Experience Levels:</strong>{" "}
                {(search.criteria?.experienceLevels || []).join(", ") || "Any"}
              </p>

              <p>
                <strong>Location:</strong>{" "}
                {search.criteria?.location || "Any location"}
              </p>

              <p>
                <strong>Minimum stipend:</strong>{" "}
                {search.criteria?.minStipend || 0}
              </p>

              <p>
                <strong>Email alerts:</strong>{" "}
                {search.emailAlertsEnabled ? "Enabled" : "Disabled"}
              </p>

              <p>
                <strong>Status:</strong>{" "}
                {search.isActive ? "Active" : "Inactive"}
              </p>

              {/* Allows the user to load an existing saved search into the form for editing [by -23101024] */}
              <button
                onClick={() => handleEdit(search)}
                style={{
                  ...styles.button,
                  background: "#2563eb",
                  color: "white",
                }}
              >
                Edit
              </button>

              {/* Allows the user to delete an existing saved search from MongoDB [by -23101024] */}
              <button
                onClick={() => handleDelete(search._id)}
                style={{
                  ...styles.button,
                  background: "#dc2626",
                  color: "white",
                }}
              >
                Delete
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default SavedSearches;
