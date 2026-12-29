// 23101106-Application Kanban Board — the gate in front of the student board endpoints.
// MODULE 2 / FEATURE 1: Keep student application lists and submissions limited to student accounts.
const requireStudent = (req, res, next) => {
  if (req.user?.role !== "student") {
    return res.status(403).json({ message: "Only students can do this." });
  }
  next();
};

module.exports = { requireStudent };
