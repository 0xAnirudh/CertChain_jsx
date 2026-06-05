/**
 * models/Block.js
 * Mongoose model representing a certificate block stored in MongoDB Atlas.
 */

const mongoose = require("mongoose");

const blockSchema = new mongoose.Schema(
  {
    index: {
      type: Number,
      required: true,
      unique: true,
      index: true,
    },
    timestamp: {
      type: String,
      required: true,
    },
    certificateData: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    previousHash: {
      type: String,
      required: true,
    },
    nonce: {
      type: Number,
      required: true,
    },
    hash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
  },
  {
    collection: "blocks",
    versionKey: false,
    minimize: false,
  }
);

module.exports = mongoose.model("Block", blockSchema);
