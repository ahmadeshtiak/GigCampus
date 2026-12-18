const requireAdmin = (req, res, next) => {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ message: "Only administrators can do this." });
  }
  next();
};

module.exports = { requireAdmin };
