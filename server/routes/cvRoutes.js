const express = require("express");
const { getCV, saveCV, checkGrammar } = require("../controllers/cvController");

const router = express.Router();

router.post("/grammar-check", checkGrammar);
router.post("/", saveCV);
router.get("/:userId", getCV);

module.exports = router;
