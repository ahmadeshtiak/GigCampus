const mongoose = require("mongoose");
const Application = require("../models/Application");
const { APPLICATION_STATUSES } = require("../models/Application");
const Gig = require("../models/Gig");
const asyncHandler = require("../utils/asyncHandler");
const HttpError = require("../utils/httpError");

const gigDetails = {
  path: "gigId",
  select: "title companyName location jobType workMode employerId",
};

const getStudentApplications = asyncHandler(async (req, res) => {
  const applications = await Application.find({ studentId: req.user.userId })
    .populate({
      ...gigDetails,
      populate: { path: "employerId", select: "name" },
    })
    .sort({ updatedAt: -1 })
    .lean();

  res.json({ applications });
});

const createApplication = asyncHandler(async (req, res) => {
  const gigId = req.body?.gigId;
  if (!mongoose.isValidObjectId(gigId)) throw new HttpError(400, "Invalid gig id.");

  const gig = await Gig.findOne({ _id: gigId, status: "open" }).select("_id");
  if (!gig) throw new HttpError(404, "This gig is no longer available.");

  try {
    const application = await Application.create({
      studentId: req.user.userId,
      gigId: gig._id,
    });
    res.status(201).json({ application });
  } catch (error) {
    if (error.code === 11000) {
      throw new HttpError(409, "You have already applied to this gig.");
    }
    throw error;
  }
});

const getEmployerApplications = asyncHandler(async (req, res) => {
  const gigIds = await Gig.distinct("_id", { employerId: req.user.userId });
  const applications = await Application.find({ gigId: { $in: gigIds } })
    .populate(gigDetails)
    .populate("studentId", "name email")
    .sort({ updatedAt: -1 })
    .lean();

  res.json({ applications });
});

const updateApplicationStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const status = req.body?.status;
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, "Invalid application id.");
  if (!APPLICATION_STATUSES.includes(status)) {
    throw new HttpError(400, "Choose a valid application status.");
  }

  const application = await Application.findById(id);
  if (!application) throw new HttpError(404, "Application not found.");

  const gig = await Gig.findOne({ _id: application.gigId, employerId: req.user.userId }).select("_id");
  if (!gig) throw new HttpError(404, "Application not found.");

  application.status = status;
  await application.save();
  await application.populate(gigDetails);

  res.json({ application });
});

module.exports = {
  getStudentApplications,
  createApplication,
  getEmployerApplications,
  updateApplicationStatus,
};
