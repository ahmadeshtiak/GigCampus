require("dotenv").config();

const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const User = require("./models/User");
const CV = require("./models/CV");
const cvRoutes = require("./routes/cvRoutes");
const subscriptionRoutes = require("./routes/subscriptionRoutes"); // MODULE 1 / FEATURE 1: Student Pro freemium plans
const reviewRoutes = require("./routes/reviewRoutes"); // MODULE 3 / FEATURE 5: contract reviews
const projectReviewRoutes = require("./routes/projectReviewRoutes"); // MODULE 3 / FEATURE 6: two-way ratings + Trust Score
const invoiceRoutes = require("./routes/invoiceRoutes");
// MODULE 3 / FEATURE 3: digital contracts [23101024]
const contractRoutes = require("./routes/contractRoutes");
const publicRoutes = require("./routes/publicRoutes"); // MODULE 3 / FEATURE 6: public CV / company pages

const savedSearchRoutes = require("./routes/savedSearchRoutes"); //Connecting the routes to server.js(savedSearchRoutes.js) / (1. in short, basically importing the endpoint connection of server/server.js to server.js))) [by -23101024]

const authRoutes = require("./routes/authRoutes"); //imports the authentication endpoints i.e., import registration and login routes for user login id

const gigRoutes = require("./routes/gigRoutes");  // Imports the gig posting and searching routes [by - 23101024]
const githubRoutes = require("./routes/githubRoutes");
const applicationRoutes = require("./routes/applicationRoutes");
const milestoneRoutes = require("./routes/milestoneRoutes");
const profileRoutes = require("./routes/profileRoutes");
const ledgerRoutes = require("./routes/ledgerRoutes");
const leaderboardRoutes = require("./routes/leaderboardRoutes");
const adminRoutes = require("./routes/adminRoutes");

const app = express();

app.use(
  cors({
    origin: [
      "http://localhost:5173", // Your local frontend URL (5173 for Vite, 3000 for CRA)
      process.env.CLIENT_URL,  // Your live Render frontend URL
    ],
    credentials: true, // Keep this if you send cookies or auth headers
  })
);
// Scans and certificates [23201097]. Scan routes sit above the 1mb parser because scanner webhooks can be larger.
app.use("/api/scans", require("./routes/scanRoutes"));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", database: "MongoDB" });
});

// 23101106-CV Builder: /api/cv/* -> routes/cvRoutes.js
app.use("/api/cv", cvRoutes);
app.use("/api/subscription", subscriptionRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/project-reviews", projectReviewRoutes);
// 23101106-Automated Invoicing: /api/invoices/* -> routes/invoiceRoutes.js
app.use("/api/invoices", invoiceRoutes);
app.use("/api/public", publicRoutes);

// MODULE 3 / FEATURE 3: digital contract API endpoints [23101024]
app.use("/api/contracts", contractRoutes);

app.use("/api/saved-searches", savedSearchRoutes); //Connect the routes to server.js (server/server.js) / [2. in short, basically connecting the endpoints of server/server.js to server.js after importing endpoints of server/server.js to server.js in the code line "const savedSearchRoutes = require("./routes/savedSearchRoutes");")) [by -23101024]

app.use("/api/auth", authRoutes); //connect imported authentication endpoints to the frontend so accessible

app.use("/api/gigs", gigRoutes);  // Connects gig posting and searching endpoints to the server. [by -23101024]
app.use("/api/github", githubRoutes);
// 23101106-Application Kanban Board: /api/applications/* -> routes/applicationRoutes.js
// MODULE 2 / FEATURE 1: Mount application tracking and employer status update endpoints.
app.use("/api/applications", applicationRoutes);
app.use("/api/milestones", milestoneRoutes);
app.use("/api/profile", profileRoutes);
// 23101106-Automated Invoicing: the earnings-ledger / receipt endpoints behind /api/ledger/*
app.use("/api/ledger", ledgerRoutes);
// MODULE 3 / FEATURE 5: milestone payment release and the student's withdrawable wallet.
app.use("/api/wallet", require("./routes/walletRoutes"));
// 23101106-University Leaderboard: /api/leaderboard/* is public (no login needed)
app.use("/api/leaderboard", leaderboardRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/certificates", require("./routes/certificateRoutes"));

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
