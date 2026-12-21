require("dotenv").config();

const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const User = require("./models/User");
const CV = require("./models/CV");
const cvRoutes = require("./routes/cvRoutes");

const savedSearchRoutes = require("./routes/savedSearchRoutes"); //Connecting the routes to server.js(savedSearchRoutes.js) / (1. in short, basically importing the endpoint connection of server/server.js to server.js))) [by -23101024]

const reviewRoutes = require("./routes/reviewRoutes");
const invoiceRoutes = require("./routes/invoiceRoutes");

const authRoutes = require("./routes/authRoutes"); //imports the authentication endpoints i.e., import registration and login routes for user login id

const gigRoutes = require("./routes/gigRoutes");  // Imports the gig posting and searching routes [by - 23101024]
const githubRoutes = require("./routes/githubRoutes");
const applicationRoutes = require("./routes/applicationRoutes");
const milestoneRoutes = require("./routes/milestoneRoutes");
const profileRoutes = require("./routes/profileRoutes");
const ledgerRoutes = require("./routes/ledgerRoutes");
const leaderboardRoutes = require("./routes/leaderboardRoutes");
const adminRoutes = require("./routes/adminRoutes");

// MODULE 3 / FEATURE 3: Import digital contract routes [23101024]
const contractRoutes = require("./routes/contractRoutes");

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", database: "MongoDB" });
});

app.use("/api/cv", cvRoutes);

app.use("/api/saved-searches", savedSearchRoutes); //Connect the routes to server.js (server/server.js) / [2. in short, basically connecting the endpoints of server/server.js to server.js after importing endpoints of server/server.js to server.js in the code line "const savedSearchRoutes = require("./routes/savedSearchRoutes");")) [by -23101024]

app.use("/api/auth", authRoutes); //connect imported authentication endpoints to the frontend so accessible

app.use("/api/reviews", reviewRoutes);
app.use("/api/invoices", invoiceRoutes);

app.use("/api/gigs", gigRoutes);  // Connects gig posting and searching endpoints to the server. [by -23101024]
app.use("/api/github", githubRoutes);
// MODULE 2 / FEATURE 1: Mount application tracking and employer status update endpoints.
app.use("/api/applications", applicationRoutes);
app.use("/api/milestones", milestoneRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/ledger", ledgerRoutes);
app.use("/api/leaderboard", leaderboardRoutes);
app.use("/api/admin", adminRoutes);

// MODULE 3 / FEATURE 3: Register digital contract API endpoints [23101024]
app.use("/api/contracts", contractRoutes);

app.get("/api/demo/student", async (_req, res) => {
  try {
    const user = await User.findOneAndUpdate(
      { email: "student@gigcampus.local" },
      {
        name: "Eshtiak Ahmad",
        email: "student@gigcampus.local",
        role: "student",
        university: "BRAC University",
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

const start = async () => {
  try {
    await connectDB();

    const port = process.env.PORT || 5000;
    app.listen(port, () => {
      console.log(`GigCampus server running on http://localhost:${port}`);
    });
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
};

start();
