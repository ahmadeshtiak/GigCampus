const express = require("express");

const {
  createSavedSearch,
  getSavedSearches,
  updateSavedSearch,
  deleteSavedSearch,
} = require("../controllers/savedSearchController");

const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// Protect all Saved Searches routes with authentication.
router.use(authMiddleware);

router.post("/", createSavedSearch);

router.get("/", getSavedSearches);

router.put("/:id", updateSavedSearch);

router.delete("/:id", deleteSavedSearch);

module.exports = router;
