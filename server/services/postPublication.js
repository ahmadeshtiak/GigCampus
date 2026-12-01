// Post-publication hook (Integration Spec §8).
// Calls Feature 4's existing notifyMatchingStudents(gig) once per gig, only when a gig becomes "open"
// for the first time (create with status "open", or publishing a draft). Never for drafts, edits,
// pause/close/reopen. Detached from the HTTP response; failures are logged and never undo the gig.
const { notifyMatchingStudents } = require("./savedSearchNotificationService");

function triggerPostPublication(gig) {
  setImmediate(async () => {
    try {
      await notifyMatchingStudents(gig);
    } catch (err) {
      console.error(`[publish] alert processing failed for gig ${gig._id}:`, err.message);
    }
  });
}

module.exports = { triggerPostPublication };
