const express = require('express');
const router = express.Router();
const { uploadVideoPuppeteer } = require('../youtube_puppeteer');
const { generateYouTubeMetadata } = require('../gemini');
const fs = require('fs');
const path = require('path');

router.post('/upload', async (req, res) => {
  try {
    const { videoFilename, title: initialTitle, description: initialDesc, privacy } = req.body;
    
    if (!videoFilename) {
        return res.status(400).json({ error: 'Video filename is required' });
    }

    const videoPath = path.join(__dirname, '..', '..', 'uploads', 'videos', videoFilename);

    if (!fs.existsSync(videoPath)) {
        return res.status(404).json({ error: 'Video file not found' });
    }

    // Generate Metadata using AI (using provided title/topic as base)
    // The user requested "use ai... to generate engaging title and description"
    // We'll use the provided title (topic) to generate better ones.
    console.log(`Generating AI metadata for topic: ${initialTitle}`);
    const metadata = await generateYouTubeMetadata(initialTitle);
    
    const finalTitle = metadata.title;
    const finalDescription = metadata.description;
    
    console.log(`AI Generated Title: ${finalTitle}`);

    // Call Puppeteer Automation
    // Note: this is a long running process!
    const result = await uploadVideoPuppeteer(videoPath, finalTitle, finalDescription, 'public'); // Force public as requested
    
    res.json({ success: true, result });

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
