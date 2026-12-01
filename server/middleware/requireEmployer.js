// Runs after authMiddleware (which sets req.user = { userId, role } from the JWT).
const requireEmployer = (req, res, next) => {
  if (req.user?.role !== "employer") {
    return res.status(403).json({ message: "Only employers can do this." });
  }
  next();
};

module.exports = { requireEmployer };
