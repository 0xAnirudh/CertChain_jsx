/**
 * db.js
 * MongoDB Atlas connection helper using Mongoose.
 */

const mongoose = require("mongoose");

async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error("MONGODB_URI is not configured in environment variables.");
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  });

  console.log(`🍃 Connected to MongoDB Atlas (${mongoose.connection.name})`);
  return mongoose.connection;
}

module.exports = { connectDB };
