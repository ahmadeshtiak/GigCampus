const requireStudent = (req, res, next) => {
  if (req.user?.role !== "student") {
    return res.status(403).json({ message: "Only students can do this." });
  }
  next();
};

module.exports = { requireStudent };
