/**
 * models/AdminSession.js
 * Mongoose model for persisting admin auth tokens in MongoDB Atlas.
 */

const mongoose = require("mongoose");

const adminSessionSchema = new mongoose.Schema(
  {
    token: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    username: {
      type: String,
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      expires: "7d",
    },
  },
  {
    collection: "admin_sessions",
    versionKey: false,
  }
);

module.exports = mongoose.model("AdminSession", adminSessionSchema);
