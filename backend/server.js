/**
 * server.js
 * Main Express server — sets up middleware, MongoDB connection, routes, and static files.
 */

const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const express = require("express");
const cors = require("cors");
const fs = require("fs");
const mongoose = require("mongoose");
const { connectDB } = require("./db");
const { Blockchain } = require("./blockchain");
const { router: certRouter, setBlockchain } = require("./routes/certificates");

const app = express();
const PORT = process.env.PORT || 3001;

// ─── Initialise the blockchain singleton ────────────────────────────────────
const blockchain = new Blockchain();
setBlockchain(blockchain); // inject into routes

// ─── Middleware ──────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─── Serve the frontend static files ────────────────────────────────────────
const frontendDistPath = path.join(__dirname, "../frontend/dist");
const frontendSourcePath = path.join(__dirname, "../frontend");
const frontendStaticPath = fs.existsSync(frontendDistPath)
  ? frontendDistPath
  : frontendSourcePath;
const frontendIndexPath = fs.existsSync(path.join(frontendDistPath, "index.html"))
  ? path.join(frontendDistPath, "index.html")
  : path.join(frontendSourcePath, "index.html");

app.use(express.static(frontendStaticPath));

// ─── API Routes ──────────────────────────────────────────────────────────────
app.use("/api", certRouter);

// ─── Verification redirect (from QR code) ───────────────────────────────────
// QR codes point to /verify/:hash — serve the frontend SPA and let
// JS on the client read the hash from the URL.
app.get("/verify/:hash", (req, res) => {
  res.sendFile(frontendIndexPath);
});

// ─── Health check ────────────────────────────────────────────────────────────
app.get("/api/health", async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      await blockchain.syncFromDB();
    }

    res.json({
      status: "OK",
      uptime: process.uptime(),
      database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
      blockchain: blockchain.getChainStats(),
    });
  } catch (err) {
    console.error("Health check error:", err);
    res.status(500).json({ status: "ERROR", error: err.message });
  }
});

// ─── Catch-all: serve frontend for any unmatched route ───────────────────────
app.get("*", (req, res) => {
  res.sendFile(frontendIndexPath);
});

// ─── Start server after connecting to MongoDB Atlas ───────────────────────────
async function startServer() {
  try {
    await connectDB();
    await blockchain.init();

    app.listen(PORT, () => {
      console.log(`\n🔗 Blockchain Certificate System running`);
      console.log(`   ➜  http://localhost:${PORT}`);
      console.log(`   ➜  API: http://localhost:${PORT}/api/health\n`);
    });
  } catch (err) {
    console.error("❌ Failed to start server:", err.message);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = app;
module.exports.startServer = startServer;
