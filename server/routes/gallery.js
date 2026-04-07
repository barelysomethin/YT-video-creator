const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');

router.get('/', (req, res) => {
    const videosDir = path.join(__dirname, '..', '..', 'uploads', 'videos');
    
    if (!fs.existsSync(videosDir)) {
        return res.json([]);
    }

    try {
        const files = fs.readdirSync(videosDir).filter(file => file.endsWith('.mp4'));
        
        // Map to objects with stats (for sorting by date)
        const videos = files.map(file => {
            const filePath = path.join(videosDir, file);
            const stats = fs.statSync(filePath);
            return {
                filename: file,
                url: `/uploads/videos/${file}`,
                createdAt: stats.birthtime,
                size: stats.size
            };
        });

        // Sort by newest first
        videos.sort((a, b) => b.createdAt - a.createdAt);

        res.json(videos);
    } catch (error) {
        console.error("Error listing videos:", error);
        res.status(500).json({ error: "Failed to list videos" });
    }
});

router.delete('/:filename', (req, res) => {
    const videosDir = path.join(__dirname, '..', '..', 'uploads', 'videos');
    const filename = req.params.filename;
    const filePath = path.join(videosDir, filename);

    // Basic security check to prevent directory traversal
    if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
        return res.status(400).json({ error: 'Invalid filename' });
    }

    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'File not found' });
    }

    try {
        fs.unlinkSync(filePath);
        res.json({ success: true, message: 'Video deleted' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete file: ' + err.message });
    }
});

module.exports = router;
