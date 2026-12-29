//front end files saved searches - F4-M1
//clear form - sorting - email notifications
//sorting button in this file
//to make fields required/must enter fields inputs
// Limit Search Name to 30 characters* -445/
// Saved search form and input validation
//Add a new field + server models ss + server services ssnotications
import React, { useEffect, useState } from "react";
import api from "./services/api"; // Imports the existing Axios API configuration which automatically attaches the logged-in user's JWT authentication token to requests [by -23101024]

import {
  JOB_TYPES,
  WORK_MODES,
  EXPERIENCE_LEVELS,
} from "./features/gigs/lib/jobOptions";

// Reusable removable tag input for saved search criteria [by -23101024]
function SearchTagInput({
  field,
  label,
  value,
  onChange,
  placeholder,
  suggestions = [],
  styles,
}) {
  const [text, setText] = useState("");

  // Converts the existing comma-separated form value into individual tags [by -23101024]
  const tags = (value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  // Adds new tags and prevents case-insensitive duplicate values [by -23101024]
  const addTags = (rawText = text) => {
    const newTags = rawText
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    const updatedTags = [...tags];

    newTags.forEach((tag) => {
      const alreadyExists = updatedTags.some(
        (existing) =>
          existing.toLowerCase() === tag.toLowerCase()
      );

      if (!alreadyExists) {
        updatedTags.push(tag);
      }
    });

    if (updatedTags.length !== tags.length) {
      onChange(updatedTags.join(", "));
    }

    setText("");
  };

  // Removes the selected tag when its X button is clicked [by -23101024]
  const removeTag = (tagToRemove) => {
    const updatedTags = tags.filter(
      (tag) => tag !== tagToRemove
    );

    onChange(updatedTags.join(", "));
  };

  return (
    <div>
      <label
        htmlFor={`saved-search-${field}`}
        style={styles.label}
      >
        {label}
      </label>

      {/* Displays the selected criteria as removable tags [by -23101024] */}
      {tags.length > 0 && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "7px",
            marginTop: "8px",
          }}
        >
          {tags.map((tag, index) => (
            <span
              key={`${tag}-${index}`}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                background: "#eaf1fe",
                color: "#2563eb",
                padding: "5px 11px",
                borderRadius: "20px",
                fontSize: "13px",
                maxWidth: "100%",
                overflowWrap: "anywhere",
              }}
            >
              {tag}
              {/* Remove Tag button (X): removes the selected tag. */}
              {/* × button: removes a tag */}
              <button
                type="button"
                onClick={() => removeTag(tag)}
                aria-label={`Remove ${tag} from ${label}`}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#2563eb",
                  cursor: "pointer",
                  fontSize: "16px",
                  lineHeight: "1",
                  padding: "0",
                }}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Allows students to add tags using Enter, commas or by leaving the input field [by -23101024] */}
      <input
        id={`saved-search-${field}`}
        style={styles.input}
        value={text}
        placeholder={placeholder}
        list={
          suggestions.length > 0
            ? `saved-search-options-${field}`
            : undefined
        }
        onChange={(e) => {
          const inputValue = e.target.value;

          if (inputValue.includes(",")) {
            addTags(inputValue);
          } else {
            setText(inputValue);
          }
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;

          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            addTags();
          }
        }}
        onBlur={() => addTags()}
      />

      {/* Displays suggestions using the existing employer gig posting options [by -23101024] */}
      {suggestions.length > 0 && (
        <datalist id={`saved-search-options-${field}`}>
          {suggestions.map((option) => (
            <option key={option} value={option} />
          ))}
        </datalist>
      )}
    </div>
  );
}
// Default values of the saved search form.
//saved searches page deafult values
//add a new field 1 //add field 1
const emptyForm = {
  name: "",
  keywords: "",
  skills: "",
  jobTypes: "",
  workModes: "",
  experienceLevels: "",
  //experienceyears: "", //1
  minStipend: 0, //Change Default Minimum Stipend
  //maxStipend: 0, //add a new field //add new maxium stipend field
  location: "",
  emailAlertsEnabled: true, //default email notififcation on/off - ture/false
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
   // sort serches code - combine them setSearches(prev => [...prev].reverse())
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  // Updates the saved search form when tags are added or removed [by -23101024]
  const handleTagChange = (field, value) => {
    setForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  // Converts comma-separated form values into arrays before saving them to MongoDB [by -23101024]
  const toArray = (value) =>
    value.split(",").map((item) => item.trim()).filter(Boolean);

  // Creates a new saved search or updates an existing saved search using the authenticated user's JWT token [by -23101024]
  const handleSubmit = async (e) => {
    e.preventDefault();

    //this code makes the field required
    if (!form.name.trim()) { //change the name to need to be required field name and copy them below after this block of codes 240-244
      // Search Name validation error message.
      setError("Please enter a search name."); //Serach name box if name entered is wrong (aka space) //Change success or error msg, this is the display msg text - massage //msg massage inside boxes
      return;
      
    } //required field ends here


    //Add a new field 2 // add new field 2
    const payload = {
      name: form.name.trim(),
      criteria: {
        keywords: form.keywords,
        skills: toArray(form.skills),
        jobTypes: toArray(form.jobTypes),
        workModes: toArray(form.workModes),
        experienceLevels: toArray(form.experienceLevels),
        //experienceyears: toArray(form.experienceyears),
        minStipend: Number(form.minStipend) || 0,
        //maxStipend: Number(form.maxStipend) || 0, //add a new field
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

      // Save Search and Update Search success messages.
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

    //Add a new field 3 //add field 3
    setForm({
      name: search.name || "",
      keywords: criteria.keywords || "",
      skills: (criteria.skills || []).join(", "),
      jobTypes: (criteria.jobTypes || []).join(", "),
      workModes: (criteria.workModes || []).join(", "),
      experienceLevels: (criteria.experienceLevels || []).join(", "),
      //experienceyears: (criteria.experienceyears || []).join(", "),
      minStipend: criteria.minStipend || 0,
      //maxStipend: criteria.maxStipend || 0, //add a new field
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
      {/* Add a new field 4 // add new field 4/5*/}
      {/* Fields / Fields code /*}
      {/* Form used to create a new saved search or edit an existing one [by -23101024] */}
      <div style={styles.card}>
        <h2>{editingId ? "Edit Saved Search" : "Create New Search"}</h2>

        <form onSubmit={handleSubmit}>
          {/* Search Name field */}
          <label style={styles.label}>Search Name *</label> {/* Search Name box/fill name */}
          <input
            style={styles.input}
            name="name"
            value={form.name}
            onChange={handleChange}
            placeholder="e.g. React Developer Jobs" //inside the box fill texts
            required //this makes the field reuired // past this inside codes to make them required after copying and modifing the required code -240
            //maxLength={8} //this input controls character length //also edit src-features-contracts.jsx //also edit server-models-savedsearches
          />

          {/* keybord Name field */}
          <label style={styles.label}>Keywords</label>
          <input
            style={styles.input}
            name="keywords"
            value={form.keywords}
            onChange={handleChange}
            placeholder="e.g. React Developer"
          />

          {/* Allows students to enter preferred skills as removable tags [by -23101024] */}
          <SearchTagInput
            field="skills" //the box/field name
            label="Skills" 
            value={form.skills}
            onChange={(value) =>
              handleTagChange("skills", value)
            }
            placeholder="Type a skill and press Enter" //the input inside box/field name
            styles={styles}
          />

          {/* Allows students to enter preferred job types as removable tags [by -23101024] */}
          <SearchTagInput
            field="jobTypes"
            label="Job Types"
            value={form.jobTypes}
            onChange={(value) =>
              handleTagChange("jobTypes", value)
            }
            placeholder="Type or select a job type and press Enter"
            suggestions={JOB_TYPES}
            styles={styles}
          />

          {/* Allows students to enter preferred work modes as removable tags [by -23101024] */}
          <SearchTagInput
            field="workModes"
            label="Work Modes"
            value={form.workModes}
            onChange={(value) =>
              handleTagChange("workModes", value)
            }
            placeholder="Type or select a work mode and press Enter"
            suggestions={WORK_MODES}
            styles={styles}
          />

          {/* Allows students to enter preferred experience levels as removable tags [by -23101024] */}
          <SearchTagInput
            field="experienceLevels"
            label="Experience Levels"
            value={form.experienceLevels}
            onChange={(value) =>
              handleTagChange("experienceLevels", value)
            }
            placeholder="Type or select an experience level and press Enter"
            suggestions={EXPERIENCE_LEVELS}
            styles={styles}
          />

          {/*
          <SearchTagInput
            field="experienceyears"
            label="Experience Years"
            value={form.experienceyears}
            onChange={(value) =>
              handleTagChange("experienceyears", value)
            }
            placeholder="Type or select an experience year and press Enter"
            suggestions={["0","1","2","3"]}
            styles={styles}
          />
          */}


          {/* Add a new field 4 // add new field 4- add new maximum stipend field */}
          {/* Maximum Stipend field input */}
          <label style={styles.label}>Minimum Stipend</label>
          <input
            style={styles.input}
            type="number"
            min="0"
            name="minStipend"
            value={form.minStipend}
            onChange={handleChange}
          />

          {/* Add a new field 4 // add new field 4- add new maximum stipend field */}
          {/* Maximum Stipend field display box code*/}

          {/*<label style={styles.label}>Maxmum Stipend</label>*/} {/* Name the added field */}
          {/*<input
            style={styles.input}
            type="number"
            min="0"
            name="maxStipend" //change to max
            value={form.maxStipend} //change to max
            onChange={handleChange}
          />

          */}

          {/* Location field input */}
          <label style={styles.label}>Location</label>
          <input
            style={styles.input}
            name="location"
            value={form.location}
            onChange={handleChange}
            placeholder="e.g. Dhaka"
            //required - if this is enabled then its requried field must
          />

          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "9px",
              marginBottom: "20px",
            }}
          >
            {/* Enable email notifications checkbox field*/}
            <input
              type="checkbox"
              name="emailAlertsEnabled"
              checked={form.emailAlertsEnabled}
              onChange={handleChange}
            />
            Enable email notifications
          </label>
          {/* Save/Update button: submits the saved search form. */}
          {/* Save Search / Update Search button */}
          {/* Same button as Save Search */}
          <button
            type="submit"  //save search button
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

          {/* Cancel button: resets form */}
          {/* Cancel button: visible when editing a saved search. */}
          {/* Cancel/Clear from update button*/}
          {/*!editingId to clear form*/}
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
              Cancel {/* display text*/}
            </button>
          )}
          {/* Cancel/Clear buttoon ends*/}

          
           

        </form>
      </div>

      {/* Displays all saved searches belonging to the currently authenticated student [by -23101024] */}
      <div style={styles.card}>
        <h2>Your Saved Searches ({searches.length})</h2> {/* Your saved seraches text*/}
        {/* Displays saved searches in their current array order. */}
        {/* sort button here*/}
        
  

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
            {/* add a new field 5 codes  // add a new field 5 //add new field 5*/}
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

              {/*
              <p>
                <strong>Experience Years</strong>{" "}
                {(search.criteria?.experienceyears || []).join(", ") || "Any"}
              </p>
              */}
              

              <p>
                <strong>Location:</strong>{" "}
                {search.criteria?.location || "Any location"}
              </p>

              <p> 
                <strong>Minimum stipend:</strong>{" "}
                {search.criteria?.minStipend || 0} 
              </p>

              {/* Add maximum stipend field */} 
              {/* Add a new field 5 // add field 5 /nxt-server-models-savedseraches*/}
              
              {/*
              <p> 
                <strong>Maxium stipend:</strong>{" "}   */} {/* stipend display */} 
                {/*  {search.criteria?.maxStipend || "No Limit"}*/}   {/* update mini to max and change 0 to "No limit"*/}
              {/* </p>
              */}

              <p>
                <strong>Email alerts:</strong>{" "}
                {search.emailAlertsEnabled ? "Enabled" : "Disabled"}
              </p>

              <p>
                <strong>Status:</strong>{" "}
                {search.isActive ? "Active" : "Inactive"}
              </p>

              {/* Allows the user to load an existing saved search into the form for editing [by -23101024] */}
              {/* edit button */}
              {/* Edit button: opens editing form */}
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
              {/* Delete button: deletes saved search */}
              {/* Delete button: removes selected saved search from MongoDB [by -23101024] */}
              {/* Allows the user to delete an existing saved search from MongoDB [by -23101024] */}
              {/* delete button*/}
              {/* default button*/}
              {/* copy sort button from here*/}
              {/* {/* Delete button: removes the selected saved search from MongoDB [by -23101024] */}

              <button
                onClick={() => handleDelete(search._id)} /* code for sort setSearches(prev => [...prev].reverse()) */
                style={{
                  ...styles.button,
                  background: "#dc2626",
                  color: "white",
                }}
              >
                Delete {/* what txt shows on frontend website*/}
              </button>
              {/* delete button end here*/}

            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default SavedSearches;