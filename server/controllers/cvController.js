const axios = require("axios");
const CV = require("../models/CV");
const mongoose = require("mongoose");

const getCV = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.userId)) {
      return res.status(400).json({ message: "Invalid user id." });
    }
    if (String(req.user.userId) !== req.params.userId) {
      return res.status(403).json({ message: "You can only view your own CV." });
    }
    const cv = await CV.findOne({ userId: req.params.userId });
    res.json(cv);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getPublicCV = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.userId)) {
      return res.status(400).json({ message: "Invalid user id." });
    }
    const cv = await CV.findOne({ userId: req.params.userId })
      .select("personalInfo fullName education skills projects trustScore totalReviews")
      .lean();
    if (!cv) {
      return res.status(404).json({ message: "CV not found." });
    }
    res.json(cv);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const saveCV = async (req, res) => {
  try {
    const { userId, personalInfo, education, skills, projects, customSections } = req.body;

    if (!userId) {
      return res.status(400).json({ message: "userId is required." });
    }
    if (!mongoose.isValidObjectId(userId)) return res.status(400).json({ message: "Invalid user id." });
    if (String(req.user.userId) !== userId) return res.status(403).json({ message: "You can only save your own CV." });
    if (personalInfo?.photo && !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(personalInfo.photo)) {
      return res.status(400).json({ message: "Profile photo must be a JPEG, PNG, or WebP image." });
    }
    if ((personalInfo?.photo?.length || 0) > 1400000) {
      return res.status(413).json({ message: "Profile photo must be smaller than 1 MB." });
    }

    const cv = await CV.findOneAndUpdate(
      { userId },
      { personalInfo, education, skills, projects, customSections },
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

module.exports = { getCV, saveCV, checkGrammar, getPublicCV };
