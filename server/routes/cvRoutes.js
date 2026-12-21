const express = require("express");
const { getCV, saveCV, checkGrammar, getPublicCV } = require("../controllers/cvController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/grammar-check", checkGrammar);
router.get("/public/:userId", getPublicCV);
router.use(authMiddleware);
router.post("/", saveCV);
router.get("/:userId", getCV);

module.exports = router;
