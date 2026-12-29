//saved serach backend files
//sorting create with button
// Saved search backend controller: create, read, update and delete.
//Api error massages - to check brower F12-Network-Fetch/XHR - Save Sarch
const SavedSearch = require("../models/SavedSearch");
const User = require("../models/User");

// Create a saved search
const createSavedSearch = async (req, res) => {
  try {
    const { name, criteria, emailAlertsEnabled } = req.body;

    const userId = req.user.userId;

    if (!name || !name.trim()) {
      return res.status(400).json({
        message: "Search name is required.", // API response message.
      });
    }

    const user = await User.findById(userId);

    if (!user || user.role !== "student") {
      return res.status(404).json({
        message: "Student account not found.",
      });
    }

    const savedSearch = await SavedSearch.create({
      userId,
      name,
      criteria,
      emailAlertsEnabled,
    });

    res.status(201).json({
      message: "Search saved successfully.", // API success response message.
      savedSearch,
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

// Get all saved searches belonging to the logged-in student
const getSavedSearches = async (req, res) => {
  try {
    const userId = req.user.userId;
    // Sort saved searches by creation date (newest first).
    const searches = await SavedSearch.find({ userId }) 
      .sort({ createdAt: -1 }); // Sort saved searches by creation date: -1 newest first, 1 oldest first. // Sort by date: -1 newest first, 1 oldest first.

    
    res.status(200).json({
      count: searches.length,
      savedSearches: searches,
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

// Update a saved search
const updateSavedSearch = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { id } = req.params;

    const savedSearch = await SavedSearch.findOne({
      _id: id,
      userId,
    });

    if (!savedSearch) {
      return res.status(404).json({
        message: "Saved search not found.",
      });
    }

    const allowedFields = [
      "name",
      "criteria",
      "emailAlertsEnabled",
      "isActive",
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        savedSearch[field] = req.body[field];
      }
    });

    await savedSearch.save();

    res.status(200).json({
      message: "Saved search updated successfully.",
      savedSearch,
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

// Delete a saved search
const deleteSavedSearch = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { id } = req.params;

    const savedSearch = await SavedSearch.findOneAndDelete({
      _id: id,
      userId,
    });

    if (!savedSearch) {
      return res.status(404).json({
        message: "Saved search not found.",
      });
    }

    res.status(200).json({
      message: "Saved search deleted successfully.",
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

module.exports = {
  createSavedSearch,
  getSavedSearches,
  updateSavedSearch,
  deleteSavedSearch,
};
