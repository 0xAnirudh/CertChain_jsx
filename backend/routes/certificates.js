/**
 * routes/certificates.js
 * REST API endpoints for certificate issuance and verification.
 */

const express = require("express");
const QRCode = require("qrcode");
const { v4: uuidv4 } = require("uuid");
const crypto = require("crypto");
const AdminSession = require("../models/AdminSession");
const router = express.Router();

const ADMIN_USERNAME = process.env.ADMIN_USERNAME;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

// ─── Shared blockchain instance (injected from server.js) ───────────────────
let blockchain;
const setBlockchain = (bc) => { blockchain = bc; };

function getAuthToken(req) {
  const headerToken = req.headers["x-admin-token"];
  if (typeof headerToken === "string" && headerToken.trim()) {
    return headerToken.trim();
  }

  const authHeader = req.headers.authorization || "";
  if (authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }

  return "";
}

async function hasValidSession(token) {
  if (!token) return false;
  const session = await AdminSession.findOne({ token }).lean();
  return Boolean(session);
}

async function requireAdmin(req, res, next) {
  try {
    const token = getAuthToken(req);
    if (!(await hasValidSession(token))) {
      return res.status(401).json({
        success: false,
        error: "You need to login as admin to access this feature.",
      });
    }

    next();
  } catch (err) {
    console.error("Auth check error:", err);
    res.status(500).json({ success: false, error: "Internal server error." });
  }
}

router.post("/auth/login", async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (!ADMIN_USERNAME || !ADMIN_PASSWORD) {
      return res.status(503).json({
        success: false,
        error: "Admin credentials are not configured.",
      });
    }

    if (username !== ADMIN_USERNAME || password !== ADMIN_PASSWORD) {
      return res.status(401).json({
        success: false,
        error: "Invalid admin credentials.",
      });
    }

    const token = crypto.randomBytes(24).toString("hex");
    await AdminSession.create({ token, username: ADMIN_USERNAME });

    res.json({
      success: true,
      token,
      username: ADMIN_USERNAME,
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ success: false, error: "Internal server error." });
  }
});

router.get("/auth/status", async (req, res) => {
  try {
    const token = getAuthToken(req);
    res.json({
      success: true,
      isAdmin: await hasValidSession(token),
    });
  } catch (err) {
    console.error("Auth status error:", err);
    res.status(500).json({ success: false, error: "Internal server error." });
  }
});

router.post("/auth/logout", async (req, res) => {
  try {
    const token = getAuthToken(req);
    if (token) {
      await AdminSession.deleteOne({ token });
    }

    res.json({ success: true });
  } catch (err) {
    console.error("Logout error:", err);
    res.status(500).json({ success: false, error: "Internal server error." });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
//  POST /api/issue
//  Issue a new certificate and mint a blockchain block.
// ─────────────────────────────────────────────────────────────────────────────
async function createVerificationQR(req, hash) {
  const configuredOrigin = (process.env.FRONTEND_URL || process.env.PUBLIC_BASE_URL || "").trim();
  const publicBase = (configuredOrigin || `${req.protocol}://${req.get("host")}`).replace(/\/+$/, "");
  const verifyUrl = `${publicBase}/verify/${hash}`;
  const qrCode = await QRCode.toDataURL(verifyUrl, {
    width: 300,
    margin: 4,
    color: { dark: "#13362b", light: "#ffffff" },
  });
  return { verifyUrl, qrCode };
}

router.post("/issue", requireAdmin, async (req, res) => {
  try {
    const { studentName, course, issuer, date, grade } = req.body;

    // Input validation
    if (!studentName || !course || !issuer || !date) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: studentName, course, issuer, date",
      });
    }

    // Sync from MongoDB and validate chain integrity before issuing
    await blockchain.syncFromDB();
    const integrity = blockchain.validateChain();
    if (!integrity.valid) {
      return res.status(500).json({
        success: false,
        error: "Blockchain integrity compromised. Cannot issue certificate.",
        details: integrity.error,
      });
    }

    // Build certificate payload
    const certificateId = uuidv4();
    const certData = {
      certificateId,
      studentName: studentName.trim(),
      course: course.trim(),
      issuer: issuer.trim(),
      date,
      grade: grade?.trim() || "Pass",
      issuedAt: new Date().toISOString(),
    };

    // Mint the block (includes proof-of-work mining and MongoDB persistence)
    const block = await blockchain.issueCertificate(certData);

    const { verifyUrl, qrCode } = await createVerificationQR(req, block.hash);

    res.status(201).json({
      success: true,
      message: "Certificate issued and recorded on the blockchain.",
      certificate: {
        ...certData,
        blockHash: block.hash,
        blockIndex: block.index,
        timestamp: block.timestamp,
        previousHash: block.previousHash,
      },
      qrCode,
      verifyUrl,
    });
  } catch (err) {
    console.error("Issue error:", err);
    res.status(500).json({ success: false, error: "Internal server error." });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
//  GET /api/verify/:hash
//  Verify a certificate by its block hash.
// ─────────────────────────────────────────────────────────────────────────────
router.get("/verify/:hash", async (req, res) => {
  try {
    const { hash } = req.params;

    if (!hash || hash.length !== 64) {
      return res.status(400).json({
        success: false,
        valid: false,
        error: "Invalid hash format. Expected 64-character SHA-256 hex string.",
      });
    }

    // Sync from MongoDB and validate chain integrity first
    await blockchain.syncFromDB();
    const integrity = blockchain.validateChain();
    if (!integrity.valid) {
      return res.status(200).json({
        success: true,
        valid: false,
        status: "CHAIN_COMPROMISED",
        error: integrity.error,
      });
    }

    // Look up the block
    const block = blockchain.getCertificateByHash(hash);
    if (!block || block.index === 0) {
      return res.status(200).json({
        success: true,
        valid: false,
        status: "NOT_FOUND",
        message: "No certificate found with this hash.",
      });
    }

    const { verifyUrl, qrCode } = await createVerificationQR(req, block.hash);
    res.json({
      success: true,
      valid: true,
      status: "VERIFIED",
      verifyUrl,
      qrCode,
      certificate: {
        ...block.certificateData,
        blockHash: block.hash,
        blockIndex: block.index,
        timestamp: block.timestamp,
        previousHash: block.previousHash,
      },
      chainIntegrity: "INTACT",
    });
  } catch (err) {
    console.error("Verify error:", err);
    res.status(500).json({ success: false, error: "Internal server error." });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
//  GET /api/chain
//  Return the full blockchain (admin use).
// ─────────────────────────────────────────────────────────────────────────────
router.get("/chain", requireAdmin, async (req, res) => {
  try {
    await blockchain.syncFromDB();
    const stats = blockchain.getChainStats();
    res.json({
      success: true,
      stats,
      chain: blockchain.getFullChain(),
    });
  } catch (err) {
    console.error("Get chain error:", err);
    res.status(500).json({ success: false, error: "Internal server error." });
  }
});

// QR codes for certificates already on the chain (admin use).
router.get("/chain/:hash/qr", requireAdmin, async (req, res) => {
  try {
    const hash = req.params.hash.toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(hash)) {
      return res.status(400).json({ success: false, error: "Invalid certificate hash." });
    }
    await blockchain.syncFromDB();
    const block = blockchain.getCertificateByHash(hash);
    if (!block || block.index === 0) {
      return res.status(404).json({ success: false, error: "Certificate not found." });
    }
    res.json({ success: true, ...(await createVerificationQR(req, block.hash)) });
  } catch (err) {
    console.error("QR generation error:", err);
    res.status(500).json({ success: false, error: "Could not generate the verification QR code." });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
//  GET /api/chain/validate
//  Validate the integrity of the entire blockchain.
// ─────────────────────────────────────────────────────────────────────────────
router.get("/chain/validate", requireAdmin, async (req, res) => {
  try {
    await blockchain.syncFromDB();
    const result = blockchain.validateChain();
    const stats = blockchain.getChainStats();
    res.json({
      success: true,
      ...result,
      stats,
    });
  } catch (err) {
    console.error("Validate chain error:", err);
    res.status(500).json({ success: false, error: "Internal server error." });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
//  DELETE /api/chain/:hash
//  Delete a certificate block and rebuild downstream hashes.
// ─────────────────────────────────────────────────────────────────────────────
router.delete("/chain/:hash", requireAdmin, async (req, res) => {
  try {
    const { hash } = req.params;
    if (!hash || hash.length !== 64) {
      return res.status(400).json({
        success: false,
        error: "Invalid hash format. Expected 64-character SHA-256 hex string.",
      });
    }

    const result = await blockchain.deleteBlockByHash(hash);
    if (!result.success) {
      return res.status(400).json(result);
    }

    return res.json({
      success: true,
      message: "Block deleted and chain rebuilt successfully.",
      deletedBlock: {
        blockHash: result.deletedBlock.hash,
        blockIndex: result.deletedBlock.index,
        certificateData: result.deletedBlock.certificateData,
      },
      stats: result.stats,
    });
  } catch (err) {
    console.error("Delete block error:", err);
    return res.status(500).json({ success: false, error: "Internal server error." });
  }
});

module.exports = { router, setBlockchain };
