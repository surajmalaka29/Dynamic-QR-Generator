require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const crypto = require('crypto');
const path = require('path');

const QRCode = require('./models/QRCode');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI;

// ── Middleware ───────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── MongoDB Connection ──────────────────────────────────────────────────────
mongoose
  .connect(MONGO_URI)
  .then(() => console.log('✅  MongoDB connected'))
  .catch((err) => {
    console.error('⚠️   MongoDB connection error:', err.message);
    console.error('    The server is running but API routes will fail.');
    console.error('    Make sure MongoDB is running: brew services start mongodb-community');
  });

// ── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Generate a URL-safe short ID (7 chars).
 */
function generateShortId() {
  return crypto.randomBytes(5).toString('base64url').slice(0, 7);
}

/**
 * Basic URL validation.
 */
function isValidUrl(str) {
  try {
    const url = new URL(str);
    return ['http:', 'https:'].includes(url.protocol);
  } catch {
    return false;
  }
}

// ── API Routes ──────────────────────────────────────────────────────────────

/**
 * POST /api/qr/create
 * Body: { targetUrl: string, title?: string }
 * Creates a new dynamic QR entry and returns the short link + qrId.
 */
app.post('/api/qr/create', async (req, res) => {
  try {
    const { targetUrl, title } = req.body;

    if (!targetUrl || !isValidUrl(targetUrl)) {
      return res.status(400).json({ error: 'A valid HTTP/HTTPS URL is required.' });
    }

    // Generate a unique short ID (retry on collision)
    let qrId;
    let exists = true;
    while (exists) {
      qrId = generateShortId();
      exists = await QRCode.findOne({ qrId });
    }

    const newQr = await QRCode.create({ qrId, targetUrl, title: title || '' });

    const shortLink = `${req.protocol}://${req.get('host')}/qr/${newQr.qrId}`;

    return res.status(201).json({
      message: 'QR code created successfully.',
      qrId: newQr.qrId,
      shortLink,
      targetUrl: newQr.targetUrl,
      title: newQr.title,
      clicks: newQr.clicks,
    });
  } catch (err) {
    console.error('Create error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
});

/**
 * GET /qr/:id
 * Redirects the visitor to the stored target URL and increments clicks.
 */
app.get('/qr/:id', async (req, res) => {
  try {
    const qr = await QRCode.findOneAndUpdate(
      { qrId: req.params.id },
      { $inc: { clicks: 1 } },
      { new: true }
    );

    if (!qr) {
      return res.status(404).send(`
        <!DOCTYPE html>
        <html lang="en">
        <head><meta charset="UTF-8"><title>Not Found</title>
        <style>body{font-family:system-ui;display:flex;justify-content:center;align-items:center;height:100vh;margin:0;background:#0f0f14;color:#e0e0e0;}
        .box{text-align:center;}.box h1{font-size:4rem;margin:0;color:#ff4d6d;}.box p{color:#9e9eb8;}</style></head>
        <body><div class="box"><h1>404</h1><p>This QR link does not exist.</p></div></body>
        </html>
      `);
    }

    return res.redirect(301, qr.targetUrl);
  } catch (err) {
    console.error('Redirect error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
});

/**
 * PUT /api/qr/update/:id
 * Body: { targetUrl: string }
 * Updates the target URL for an existing QR code (the "rewrite" feature).
 */
app.put('/api/qr/update/:id', async (req, res) => {
  try {
    let { targetUrl, title } = req.body;

    if (targetUrl && !targetUrl.match(/^https?:\/\//i)) {
      targetUrl = 'https://' + targetUrl;
    }

    if (targetUrl && !isValidUrl(targetUrl)) {
      return res.status(400).json({ error: 'A valid HTTP/HTTPS URL is required.' });
    }

    if (!targetUrl && title === undefined) {
      return res.status(400).json({ error: 'Provide a new URL or Name to update.' });
    }

    const updateFields = {};
    if (targetUrl) updateFields.targetUrl = targetUrl;
    if (title !== undefined) updateFields.title = title;

    const qr = await QRCode.findOneAndUpdate(
      { qrId: req.params.id },
      updateFields,
      { new: true }
    );

    if (!qr) {
      return res.status(404).json({ error: 'QR code not found.' });
    }

    return res.json({
      message: 'Target URL updated successfully.',
      qrId: qr.qrId,
      targetUrl: qr.targetUrl,
      title: qr.title,
      clicks: qr.clicks,
    });
  } catch (err) {
    console.error('Update error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
});

/**
 * GET /api/qr/all
 * Returns all QR codes, newest first.
 */
app.get('/api/qr/all', async (req, res) => {
  try {
    const qrs = await QRCode.find().sort({ createdAt: -1 });

    const host = `${req.protocol}://${req.get('host')}`;
    const results = qrs.map((qr) => ({
      qrId: qr.qrId,
      title: qr.title || '',
      targetUrl: qr.targetUrl,
      clicks: qr.clicks,
      shortLink: `${host}/qr/${qr.qrId}`,
      createdAt: qr.createdAt,
      updatedAt: qr.updatedAt,
    }));

    return res.json(results);
  } catch (err) {
    console.error('List error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
});

/**
 * DELETE /api/qr/delete/:id
 * Deletes a QR code entry.
 */
app.delete('/api/qr/delete/:id', async (req, res) => {
  try {
    const qr = await QRCode.findOneAndDelete({ qrId: req.params.id });

    if (!qr) {
      return res.status(404).json({ error: 'QR code not found.' });
    }

    return res.json({ message: 'QR code deleted successfully.', qrId: qr.qrId });
  } catch (err) {
    console.error('Delete error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
});

// ── Start Server ────────────────────────────────────────────────────────────
if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, () => {
    console.log(`🚀  Server running at http://localhost:${PORT}`);
  });
}

// Export for Vercel Serverless Functions
module.exports = app;
