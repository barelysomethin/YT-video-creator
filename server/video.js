const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('ffmpeg-static');
const ffprobePath = require('ffprobe-static');
const path = require('path');
const fs = require('fs');

// Set ffmpeg and ffprobe paths
ffmpeg.setFfmpegPath(ffmpegPath);
ffmpeg.setFfprobePath(ffprobePath.path);

async function createVideo(topic, audioFilename, imageFilename, musicFilename = null, musicVolume = 0.2, customFilename = null) {
  return new Promise((resolve, reject) => {
    // Paths
    const uploadsDir = path.join(__dirname, '..', 'uploads');
    const audioPath = path.join(uploadsDir, 'audio', audioFilename);
    const imagePath = path.join(uploadsDir, 'images', imageFilename);
    const musicPath = musicFilename ? path.join(uploadsDir, 'audio', musicFilename) : null;
    
    // Output path
    const timestamp = Date.now();
    let outputFilename;
    if (customFilename) {
        const safeName = customFilename.replace(/[^a-z0-9\s-_]/gi, '').trim().replace(/\s+/g, '_');
        outputFilename = `${safeName}.mp4`;
    } else {
        const cleanTopic = topic.replace(/[^a-z0-9]/gi, '_').toLowerCase();
        outputFilename = `${cleanTopic}_${timestamp}.mp4`;
    }
    const outputPath = path.join(uploadsDir, 'videos', outputFilename);

    console.log(`Starting video generation for: ${topic}`);
    
    // Create command
    let command = ffmpeg();

    // Input 0: Image (Looped)
    command.input(imagePath).loop();

    // Input 1: TTS Audio
    command.input(audioPath);

    // Standard Output Options for high compatibility
    const outputOptions = [
        '-c:v libx264',
        '-preset ultrafast', // Optimize for speed
        '-tune stillimage',
        '-r 2', // Ultra low framerate (2fps) for max speed
        '-pix_fmt yuv420p',
        // Force 480p Resolution (854x480)
        '-vf scale=854:480:force_original_aspect_ratio=decrease,pad=854:480:(ow-iw)/2:(oh-ih)/2', 
        '-shortest', // Stop when the shortest input (TTS audio) ends
        '-c:a aac',
        '-b:a 128k', // 128k is sufficient for voice + background music
        '-ac 2',
        '-movflags +faststart' // Optimize for web playback
    ];

    // Handle Audio Mixing
    if (musicPath && fs.existsSync(musicPath)) {
        // Input 2: Background Music (Looped)
        command.input(musicPath).inputOptions(['-stream_loop', '-1']);
        
        // Simple Mix Filter
        // We use a simpler filter chain that is less prone to format errors
        // [1:a] (TTS) + [2:a] (Music) -> Mix
        // duration=first: limit mix length to TTS Audio length
        command.complexFilter([
            `[2:a]volume=${musicVolume}[bg]`,
            `[1:a][bg]amix=inputs=2:duration=first:dropout_transition=2[aout]`
        ]);
        
        // Map streams
        outputOptions.push('-map 0:v');
        outputOptions.push('-map [aout]');
    } else {
        // No Music - Standard Map
        // ffmpeg auto-maps 0:v and 1:a if we don't specify, but let's be explicit
        outputOptions.push('-map 0:v');
        outputOptions.push('-map 1:a');
    }

    command
      .outputOptions(outputOptions)
      .save(outputPath)
      .on('start', (commandLine) => {
          console.log('Spawned Ffmpeg with command: ' + commandLine);
      })
          .on('error', (err, stdout, stderr) => {
        console.error('Error creating video:', err);
        console.error('ffmpeg stderr:', stderr);
        reject(err);
      })
      .on('end', () => {
        console.log('Video created successfully:', outputPath);
        resolve({
          filename: outputFilename,
          path: outputPath,
          url: `/uploads/videos/${outputFilename}`
        });
      });
  });
}

module.exports = { createVideo };
