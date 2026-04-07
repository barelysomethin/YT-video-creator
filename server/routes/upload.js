const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');

// Configure storage for different file types
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const type = req.body.type || 'unknown';
    let dest = path.join(__dirname, '..', '..', 'uploads');
    
    if (type === 'audio') dest = path.join(dest, 'audio');
    else if (type === 'image') dest = path.join(dest, 'images');
    else dest = path.join(dest, 'temp'); // fallback

    cb(null, dest);
  },
  filename: function (req, file, cb) {
    // Keep original extension
    const ext = path.extname(file.originalname);
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + ext);
  }
});

const upload = multer({ storage: storage });

router.post('/', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }
  
  res.json({ 
    success: true, 
    filename: req.file.filename,
    path: req.file.path
  });
});

module.exports = router;
