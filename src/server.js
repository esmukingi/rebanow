require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const http = require('http');
const adminRoutes = require('./routes/adminRoutes');
const publicRoutes = require('./routes/publicRoutes');
const { errorHandler } = require('./middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({
  origin: '*', // Allow all origins
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve uploaded files
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// Routes
app.use('/api/admin', adminRoutes);
app.use('/api', publicRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Auto-ping to prevent server sleep (Render free tier)
// Pings itself every 14 minutes to keep the server awake
const PING_INTERVAL = 14 * 60 * 1000; // 14 minutes
const PING_URL = process.env.PING_URL || null; // Set this to your Render URL in production

if (PING_URL) {
  setInterval(async () => {
    try {
      const https = require('https');
      https.get(PING_URL, (res) => {
        console.log(`[Auto-ping] Server pinged at ${new Date().toISOString()}`);
      }).on('error', (err) => {
        console.log(`[Auto-ping] Warning: ${err.message}`);
      });
    } catch (error) {
      console.log(`[Auto-ping] Warning: ${error.message}`);
    }
  }, PING_INTERVAL);
  console.log(`[Auto-ping] Enabled - will ping ${PING_URL} every 14 minutes`);
}

// Error handling
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
