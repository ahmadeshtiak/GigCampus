
//add a new field 7/ add new field 7 after src and server
const SavedSearch = require("../models/SavedSearch");
const User = require("../models/User");
const { sendEmail } = require("./emailService");

// Checks whether a gig matches a student's saved search criteria [by -23101024]
const matchesSavedSearch = (gig, criteria) => {

  // Checks whether two text values match without considering uppercase or lowercase letters.
  const matchesText = (value, target) => {
    return value?.toLowerCase().includes(target.toLowerCase());
  };

  // Checks whether at least one selected option matches the gig's value.
  const matchesArray = (selectedValues, gigValue) => {
    if (!selectedValues || selectedValues.length === 0) {
      return true;
    }

    return selectedValues.some(
      (value) =>
        value.toLowerCase() === gigValue?.toLowerCase()
    );
  };

  // Checks whether the gig title or description contains the saved keyword.
  if (criteria.keywords && criteria.keywords.trim()) {
    const keyword = criteria.keywords.trim();

    const keywordMatches =
      matchesText(gig.title, keyword) ||
      matchesText(gig.description, keyword);

    if (!keywordMatches) return false;
  }

  // Checks whether at least one saved skill matches the gig's required skills.
  if (criteria.skills?.length > 0) {
    const skillMatches = criteria.skills.some((savedSkill) =>
      gig.skills.some(
        (gigSkill) =>
          gigSkill.toLowerCase() === savedSkill.toLowerCase()
      )
    );

    if (!skillMatches) return false;
  }

  // Checks whether the gig matches one of the student's preferred job types.
  if (!matchesArray(criteria.jobTypes, gig.jobType)) {
    return false;
  }

  // Checks whether the gig matches one of the student's preferred work modes.
  if (!matchesArray(criteria.workModes, gig.workMode)) {
    return false;
  }

  // Checks whether the gig matches one of the student's preferred experience levels.
  if (!matchesArray(criteria.experienceLevels, gig.experienceLevel)) {
    return false;
  }

  /*
    if (!matchesArray(criteria.experienceyears, gig.experienceyears)) {
    return false;
  }
  */
  
  //add a new field 7 //add new field 7
  // Checks whether the offered stipend meets the student's minimum requirement.
  if (
    criteria.minStipend !== null &&
    criteria.minStipend !== undefined &&
    gig.stipend < criteria.minStipend
  ) {
    return false;
  }

  //add a new field 7 //add new field 7 - maximum stipend
  //add a new field 7 maximum stipend 
  /*
  if (
    criteria.maxStipend !== null &&
    criteria.minStipend !== undefined &&
    gig.stipend < criteria.minStipend
  ) {
    return false;
  }
  */


  // Checks whether the gig location matches the student's preferred location.
  if (
    criteria.location &&
    criteria.location.trim() &&
    !matchesText(gig.location, criteria.location.trim())
  ) {
    return false;
  }

  // Returns true when the gig satisfies all specified saved search criteria.
  return true;
};

// Sends email notifications to students whose active saved searches match a newly posted gig.
const notifyMatchingStudents = async (gig) => {
  try {
    // Retrieves active saved searches with email notifications enabled.
    const savedSearches = await SavedSearch.find({
      isActive: true,
      emailAlertsEnabled: true,
    });

    // Groups matching saved searches by student to avoid sending duplicate emails.
    const matchingStudents = new Map();

    for (const savedSearch of savedSearches) {
      const userId = savedSearch.userId.toString();

      // Checks whether the gig matches this student's saved search.
      if (!matchesSavedSearch(gig, savedSearch.criteria)) {
        continue;
      }

      if (!matchingStudents.has(userId)) {
        matchingStudents.set(userId, {
          savedSearches: [],
        });
      }

      matchingStudents.get(userId).savedSearches.push(
        savedSearch.name
      );
    }

    let emailsSent = 0;
    let emailsFailed = 0;

    // Sends one notification email to each student with matching saved searches.
    for (const [userId, match] of matchingStudents) {
      try {
        // Retrieves the student's email address and name.
        const user = await User.findOne({
          _id: userId,
          role: "student",
        }).select("name email");

        if (!user || !user.email) {
          continue;
        }

        // Creates the list of matching saved search names.
        const searchNames = match.savedSearches
          .map((name) => `<li>${escapeHtml(name)}</li>`)
          .join("");

        // Sends an email through the configured email provider (Resend or Brevo).
        await sendEmail({
          to: user.email,
          subject: `New gig matching your saved search: ${gig.title}`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto;">
              <h2>New Gig Opportunity!</h2>

              <p>Hello ${escapeHtml(user.name)},</p>

              <p>A newly posted gig matches your saved search criteria.</p>

              <h3>${escapeHtml(gig.title)}</h3>

              <p>${escapeHtml(gig.description)}</p>

              <p><strong>Job Type:</strong> ${escapeHtml(gig.jobType)}</p>

              <p><strong>Work Mode:</strong> ${escapeHtml(gig.workMode)}</p>

              <p><strong>Experience Level:</strong> ${escapeHtml(gig.experienceLevel)}</p>

              <p><strong>Stipend:</strong> ${gig.stipend}</p>

              <p><strong>Location:</strong> ${escapeHtml(gig.location || "Not specified")}</p>

              <p><strong>Required Skills:</strong> ${escapeHtml((gig.skills || []).join(", "))}</p>

              <h4>Matching Saved Searches:</h4>

              <ul>${searchNames}</ul>

              <p>Log in to GigCampus to explore this opportunity.</p>

              <p>Best regards,<br/>GigCampus Team</p>
            </div>
          `,
        });

        emailsSent++;

      } catch (emailError) {
        emailsFailed++;

        console.error(
          `Notification failed for student ${userId}:`,
          emailError.message
        );
      }
    }

    console.log("Gig notification process completed.");
    console.log("Emails sent:", emailsSent);
    console.log("Emails failed:", emailsFailed);

    return {
      emailsSent,
      emailsFailed,
    };

  } catch (error) {
    console.error("Gig matching notification error:", error.message);

    return {
      emailsSent: 0,
      emailsFailed: 0,
      error: error.message,
    };
  }
};

// Escapes HTML special characters before inserting database values into notification emails.
const escapeHtml = (value = "") => {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });
};

module.exports = {
  notifyMatchingStudents,
};
