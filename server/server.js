require("dotenv").config();

const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const User = require("./models/User");
const CV = require("./models/CV");
const cvRoutes = require("./routes/cvRoutes");

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", database: "MongoDB" });
});

app.use("/api/cv", cvRoutes);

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
