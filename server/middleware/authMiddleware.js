
const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Verifies the JWT token before allowing access to protected routes.
const authMiddleware = async (req, res, next) => {
  try {
    // Get the token from the Authorization header.
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Authentication required. Please log in.",
      });
    }

    // Extract the token.
    const token = authHeader.split(" ")[1];

    // Verify the token using the secret stored in .env.
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (process.env.NODE_ENV !== "test") {
      const user = await User.findById(decoded.userId).select("isBanned tokenVersion");
      const tokenVersion = decoded.tokenVersion ?? 0;
      if (!user || user.isBanned || (user.tokenVersion || 0) !== tokenVersion) {
        return res.status(401).json({ message: "This account session is no longer active. Please log in again." });
      }
    }

    // Attach authenticated user information to the request.
    req.user = decoded;

    // Allow the request to continue.
    next();

  } catch (error) {
    if (error.name !== "JsonWebTokenError" && error.name !== "TokenExpiredError") {
      return next(error);
    }
    return res.status(401).json({
      message: "Invalid or expired authentication token.",
    });
  }
};

module.exports = authMiddleware;
