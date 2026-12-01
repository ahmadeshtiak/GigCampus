const express = require("express");

const {
  createGig,
  getGigs,
} = require("../controllers/gigController");

const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// Protect all gig routes with authentication.
router.use(authMiddleware);

// Allow authenticated employers to create gigs.
router.post("/", createGig);

// Allow authenticated students to search and filter gigs.
router.get("/", getGigs);

module.exports = router;
