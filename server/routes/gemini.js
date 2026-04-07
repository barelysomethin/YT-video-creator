const express = require('express');
const router = express.Router();
const { generateScript, generateLongScript } = require('../gemini');
const fs = require('fs');
const path = require('path');

router.post('/generate', async (req, res) => {
  try {
    const { topic } = req.body;
    if (!topic) {
      return res.status(400).json({ error: 'Topic is required' });
    }

    const result = await generateScript(topic);
    res.json({ success: true, ...result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/long-script', async (req, res) => {
  try {
    const { topic, parts } = req.body;
    if (!topic) {
      return res.status(400).json({ error: 'Topic is required' });
    }

    // Set headers for chunked transfer
    res.writeHead(200, {
        'Content-Type': 'text/plain',
        'Connection': 'keep-alive',
        'Cache-Control': 'no-cache'
    });

    // Pass an onChunk callback to write directly to the response
    const result = await generateLongScript(topic, parts, (chunk) => {
        res.write(chunk);
    });

    // We can't send JSON at the end if we've been sending text. 
    // The client should know that the stream simply ends.
    // Or we could send a delimiter, but standard text stream is fine.
    
    // If we want to send the metadata (filename) at the end, we might need a custom protocol 
    // or just let the client assume success if stream finishes.
    // For now, closing the stream is sufficient.
    
    res.end();
    // Or we could send a delimiter, but standard text stream is fine.
    
    // If we want to send the metadata (filename) at the end, we might need a custom protocol 
    // or just let the client assume success if stream finishes.
    // For now, closing the stream is sufficient.
    
    res.end();
    
  } catch (error) {
    console.error("Long script generation error:", error);
    // If headers haven't been sent, send JSON error. 
    // If they have, we might need to write the error to the stream (which is messy).
    if (!res.headersSent) {
        res.status(500).json({ error: error.message });
    } else {
        res.write(`\n\nError: ${error.message}`);
        res.end();
    }
  }
});

router.post('/save', (req, res) => {
  try {
    const { filename, content } = req.body;
    if (!filename || !content) {
      return res.status(400).json({ error: 'Filename and content are required' });
    }

    const filePath = path.join(__dirname, '..', '..', 'uploads', 'scripts', filename);
    fs.writeFileSync(filePath, content);
    
    res.json({ success: true, message: 'Script saved successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
