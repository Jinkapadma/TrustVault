require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('./config/db');
const { createApp } = require('./app');

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  try {
    await connectDB(process.env.MONGO_URI);
    console.log('Connected to MongoDB database: trustvault');

    const app = createApp({
      mongoClient: mongoose.connection.getClient(),
    });

    app.listen(PORT, () => {
      console.log(`TrustVault server listening on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start TrustVault server:', err.message);
    process.exit(1);
  }
}

startServer();

