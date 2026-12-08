
const jwt = require("jsonwebtoken");

// Verifies the JWT token before allowing access to protected routes.
const authMiddleware = (req, res, next) => {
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

    // Attach authenticated user information to the request.
    req.user = decoded;

    // Allow the request to continue.
    next();

  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired authentication token.",
    });
  }
};

module.exports = authMiddleware;
