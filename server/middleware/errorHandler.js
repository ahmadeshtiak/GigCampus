const { ZodError } = require("zod");
const mongoose = require("mongoose");

// Router-level error handler for the gig posting routes (mounted at the end of routes/gigRoutes.js).
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({ message: "The uploaded file exceeds the allowed size." });
  }
  if (err.name === "MulterError") {
    return res.status(400).json({ message: "The uploaded file could not be accepted." });
  }
  if (err instanceof ZodError) {
    return res.status(422).json({
      message: "Some fields need attention.",
      errors: err.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
    });
  }
  if (err instanceof mongoose.Error.ValidationError) {
    return res.status(422).json({
      message: "Some fields need attention.",
      errors: Object.values(err.errors).map((e) => ({ field: e.path, message: e.message })),
    });
  }
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ message: "Invalid identifier." });
  }
  if (err.expose && err.status) {
    return res.status(err.status).json({ message: err.message, ...(err.errors ? { errors: err.errors } : {}) });
  }
  console.error("[gigs] unexpected error:", err);
  res.status(500).json({ message: "Something went wrong on our side. Please try again." });
}

module.exports = { errorHandler };
