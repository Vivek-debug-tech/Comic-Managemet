// Serverless function entry point for deployment (e.g., Vercel)
// This file exports the Express app for serverless environments

const app = require('../server');

// Export the Express app as a serverless function
module.exports = app;
