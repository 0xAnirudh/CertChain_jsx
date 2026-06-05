/**
 * blockchain.js
 * Core blockchain implementation for certificate verification.
 * Uses SHA-256 hashing, linked blocks, and MongoDB Atlas persistence.
 */

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const BlockModel = require("./models/Block");

// ─────────────────────────────────────────────
//  Block Class
//  Each block represents one issued certificate.
// ─────────────────────────────────────────────
class Block {
  constructor(index, certificateData, previousHash = "0", timestamp, nonce = 0, hash) {
    this.index = index;
    this.timestamp = timestamp || new Date().toISOString();
    this.certificateData = certificateData; // { studentName, course, issuer, date, certificateId }
    this.previousHash = previousHash;
    this.nonce = nonce;
    this.hash = hash || this.calculateHash();
  }

  /**
   * Compute SHA-256 hash of the block's contents.
   * Any change to data will produce a completely different hash,
   * breaking the chain integrity.
   */
  calculateHash() {
    const content =
      this.index +
      this.timestamp +
      JSON.stringify(this.certificateData) +
      this.previousHash +
      this.nonce;

    return crypto.createHash("sha256").update(content).digest("hex");
  }

  /**
   * Simple proof-of-work: mine until hash starts with difficulty prefix.
   * Keeps the blockchain concept authentic without heavy computation.
   */
  mineBlock(difficulty = 2) {
    const prefix = "0".repeat(difficulty);
    while (!this.hash.startsWith(prefix)) {
      this.nonce++;
      this.hash = this.calculateHash();
    }
  }

  toDocument() {
    return {
      index: this.index,
      timestamp: this.timestamp,
      certificateData: this.certificateData,
      previousHash: this.previousHash,
      nonce: this.nonce,
      hash: this.hash,
    };
  }

  static fromJSON(data) {
    return new Block(
      data.index,
      data.certificateData,
      data.previousHash,
      data.timestamp,
      data.nonce,
      data.hash
    );
  }
}

// ─────────────────────────────────────────────
//  Blockchain Class
//  Manages the chain of certificate blocks in MongoDB Atlas.
// ─────────────────────────────────────────────
class Blockchain {
  constructor(seedPath = path.join(__dirname, "data", "blockchain.json")) {
    this.seedPath = seedPath;
    this.difficulty = 2; // Proof-of-work difficulty
    this.chain = [];
  }

  /**
   * Initialize the blockchain from MongoDB Atlas.
   * If the MongoDB collection is empty, seeds from legacy blockchain.json if present,
   * otherwise creates and persists the genesis block.
   */
  async init() {
    await this.syncFromDB();

    if (this.chain.length === 0) {
      const legacyChain = this.loadLegacySeedFromDisk();
      const initialBlocks =
        legacyChain && legacyChain.length > 0
          ? legacyChain
          : [this.createGenesisBlock()];

      await BlockModel.insertMany(initialBlocks.map((b) => b.toDocument()));
      this.chain = initialBlocks;
      console.log(
        legacyChain && legacyChain.length > 0
          ? `📦 Migrated ${initialBlocks.length} existing blocks from blockchain.json to MongoDB Atlas`
          : "🧱 Created and persisted Genesis block in MongoDB Atlas"
      );
    }

    return this.chain;
  }

  /** Load the latest chain state from MongoDB Atlas sorted by block index. */
  async syncFromDB() {
    const docs = await BlockModel.find({}).sort({ index: 1 }).lean();
    this.chain = docs.map((doc) => Block.fromJSON(doc));
    return this.chain;
  }

  /** Genesis block — the first block, with no certificate data. */
  createGenesisBlock() {
    return new Block(
      0,
      { studentName: "GENESIS", course: "GENESIS", issuer: "SYSTEM", date: "2024-01-01" },
      "0"
    );
  }

  /** Returns the most recently added block. */
  getLatestBlock() {
    return this.chain[this.chain.length - 1];
  }

  /**
   * Issue a new certificate by adding a block to the chain and persisting to MongoDB.
   * @param {Object} certData - Certificate payload
   * @returns {Promise<Block>} The newly created block
   */
  async issueCertificate(certData) {
    await this.syncFromDB();

    const newBlock = new Block(
      this.chain.length,
      certData,
      this.getLatestBlock().hash
    );
    newBlock.mineBlock(this.difficulty);

    await BlockModel.create(newBlock.toDocument());
    this.chain.push(newBlock);

    return newBlock;
  }

  /**
   * Remove a certificate block by hash and rebuild downstream blocks so
   * index/previousHash links remain valid in MongoDB Atlas.
   * @param {string} hash
   * @returns {Promise<{ success: boolean, deletedBlock?: Block, stats?: object, error?: string }>}
   */
  async deleteBlockByHash(hash) {
    if (!hash || typeof hash !== "string") {
      return { success: false, error: "Block hash is required." };
    }

    await this.syncFromDB();

    const targetIndex = this.chain.findIndex((block) => block.hash === hash);
    if (targetIndex === -1) {
      return { success: false, error: "Block not found." };
    }

    if (targetIndex === 0) {
      return { success: false, error: "Genesis block cannot be deleted." };
    }

    const deletedBlock = this.chain[targetIndex];
    const remaining = this.chain.filter((_, index) => index !== targetIndex);
    const rebuiltChain = [remaining[0]];

    for (let i = 1; i < remaining.length; i++) {
      const source = remaining[i];
      const previousBlock = rebuiltChain[i - 1];
      const rebuiltBlock = new Block(
        i,
        source.certificateData,
        previousBlock.hash,
        source.timestamp
      );
      rebuiltBlock.mineBlock(this.difficulty);
      rebuiltChain.push(rebuiltBlock);
    }

    const tailDocs = rebuiltChain.slice(targetIndex).map((b) => b.toDocument());
    await this.replaceTailInDB(targetIndex, tailDocs);
    this.chain = rebuiltChain;

    return {
      success: true,
      deletedBlock,
      stats: this.getChainStats(),
    };
  }

  /** Replace blocks from `startIndex` onward inside a transaction when supported. */
  async replaceTailInDB(startIndex, tailDocs) {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await BlockModel.deleteMany({ index: { $gte: startIndex } }, { session });
        if (tailDocs.length > 0) {
          await BlockModel.insertMany(tailDocs, { session });
        }
      });
    } catch (error) {
      const isTxnUnsupported =
        error.code === 20 ||
        /Transaction numbers are only allowed on a replica set/i.test(error.message);
      if (!isTxnUnsupported) {
        throw error;
      }

      await BlockModel.deleteMany({ index: { $gte: startIndex } });
      if (tailDocs.length > 0) {
        await BlockModel.insertMany(tailDocs);
      }
    } finally {
      await session.endSession();
    }
  }

  /**
   * Look up a certificate block by its SHA-256 hash.
   * @param {string} hash - The block hash to search for
   * @returns {Block|null} The matching block, or null
   */
  getCertificateByHash(hash) {
    return this.chain.find((block) => block.hash === hash) || null;
  }

  /**
   * Look up a certificate by certificateId inside certData.
   * @param {string} certId
   */
  getCertificateById(certId) {
    return (
      this.chain.find(
        (block) =>
          block.certificateData && block.certificateData.certificateId === certId
      ) || null
    );
  }

  /**
   * Validate the entire blockchain.
   * Checks:
   *  1. Each block's stored hash matches its recalculated hash.
   *  2. Each block's previousHash matches the prior block's hash.
   * @returns {{ valid: boolean, error?: string }}
   */
  validateChain() {
    if (this.chain.length === 0) {
      return { valid: false, error: "Blockchain is empty." };
    }

    for (let i = 1; i < this.chain.length; i++) {
      const current = this.chain[i];
      const previous = this.chain[i - 1];

      // Recompute hash from scratch and compare
      const recomputed = new Block(
        current.index,
        current.certificateData,
        current.previousHash,
        current.timestamp,
        current.nonce
      );
      const recomputedHash = recomputed.calculateHash();

      if (current.hash !== recomputedHash) {
        return {
          valid: false,
          error: `Block #${i} has been tampered with. Hash mismatch.`,
        };
      }

      if (current.previousHash !== previous.hash) {
        return {
          valid: false,
          error: `Block #${i} is broken from its predecessor. Chain compromised.`,
        };
      }
    }
    return { valid: true };
  }

  /**
   * Return summary statistics about the chain.
   */
  getChainStats() {
    if (this.chain.length === 0) {
      return {
        totalBlocks: 0,
        totalCertificates: 0,
        isValid: false,
        latestHash: null,
      };
    }

    return {
      totalBlocks: this.chain.length,
      totalCertificates: this.chain.length - 1, // exclude genesis
      isValid: this.validateChain().valid,
      latestHash: this.getLatestBlock().hash,
    };
  }

  /** Return the full chain (for admin inspection). */
  getFullChain() {
    return this.chain;
  }

  /** Load legacy chain state from disk once if migrating from local JSON. */
  loadLegacySeedFromDisk() {
    try {
      if (!this.seedPath || !fs.existsSync(this.seedPath)) {
        return null;
      }

      const raw = fs.readFileSync(this.seedPath, "utf8");
      if (!raw.trim()) {
        return null;
      }

      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        return null;
      }

      return parsed.map((block) => Block.fromJSON(block));
    } catch (error) {
      console.warn("Unable to read legacy blockchain seed file:", error.message);
      return null;
    }
  }
}

module.exports = { Block, Blockchain };
