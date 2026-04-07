require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve Static Uploads (Crucial for video preview)
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// Ensure uploads directories exist
const uploadDirs = [
  'uploads/scripts',
  'uploads/audio',
  'uploads/images',
  'uploads/videos',
  'uploads/temp'
];

uploadDirs.forEach(dir => {
  const fullPath = path.join(__dirname, '..', dir);
  if (!fs.existsSync(fullPath)) {
    fs.mkdirSync(fullPath, { recursive: true });
  }
});

// Routes
const geminiRoutes = require('./routes/gemini');
const videoRoutes = require('./routes/video');
const youtubeRoutes = require('./routes/youtube');
const uploadRoutes = require('./routes/upload'); // New route
const galleryRoutes = require('./routes/gallery');

app.use('/api/gemini', geminiRoutes);
app.use('/api/video', videoRoutes);
app.use('/api/youtube', youtubeRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/gallery', galleryRoutes);

app.get('/', (req, res) => {
  res.send('AI Video Automation Server Running');
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
