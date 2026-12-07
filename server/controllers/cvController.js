const axios = require("axios");
const CV = require("../models/CV");

const getCV = async (req, res) => {
  try {
    const cv = await CV.findOne({ userId: req.params.userId });
    res.json(cv);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const saveCV = async (req, res) => {
  try {
    const { userId, personalInfo, education, skills, projects } = req.body;

    if (!userId) {
      return res.status(400).json({ message: "userId is required." });
    }

    const cv = await CV.findOneAndUpdate(
      { userId },
      { personalInfo, education, skills, projects },
      { new: true, upsert: true, runValidators: true }
    );

    res.json({ message: "CV saved successfully.", cv });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const checkGrammar = async (req, res) => {
  try {
    const { text } = req.body;

    if (!text || !text.trim()) {
      return res.json({ matches: [] });
    }

    const params = new URLSearchParams({
      text,
      language: "en-US",
    });

    const response = await axios.post(
      "https://api.languagetool.org/v2/check",
      params,
      { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
    );

    res.json(response.data);
  } catch (error) {
    res.status(502).json({
      message: "LanguageTool could not process this text.",
    });
  }
};

module.exports = { getCV, saveCV, checkGrammar };
