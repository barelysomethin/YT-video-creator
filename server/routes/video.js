const express = require('express');
const router = express.Router();
const { createVideo } = require('../video');

router.post('/create', async (req, res) => {
  try {
    const { topic, audioFilename, imageFilename, musicFilename, musicVolume, customFilename } = req.body;

    if (!topic || !audioFilename || !imageFilename) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Trigger video creation
    // Here we await it for simplicity, but long videos might timeout the request.
    const result = await createVideo(topic, audioFilename, imageFilename, musicFilename, musicVolume, customFilename);
    
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
