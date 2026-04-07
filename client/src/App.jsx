import { useState, useEffect } from 'react'
import axios from 'axios'
import './index.css'

function App() {
  console.log("App Rendering..."); // Debug log

  const [topic, setTopic] = useState('')
  const [script, setScript] = useState('')
  const [loading, setLoading] = useState(false)
  
  // Media State
  const [audioFile, setAudioFile] = useState(null)
  const [imageFile, setImageFile] = useState(null)
  
  // Music State
  const [musicFile, setMusicFile] = useState(null)
  const [musicVolume, setMusicVolume] = useState(0.2) // Default 20%
  
  // Video Settings
  const [videoTitle, setVideoTitle] = useState('')

  // Content Generation State
  const [generatingVideo, setGeneratingVideo] = useState(false)
  // Gallery State
  const [gallery, setGallery] = useState([])
  const [uploadingId, setUploadingId] = useState(null)
  
  // Fetch Gallery
  const fetchGallery = async () => {
    try {
        console.log("Fetching gallery...");
        const res = await axios.get('http://localhost:5000/api/gallery');
        if (Array.isArray(res.data)) {
            setGallery(res.data);
        } else {
            console.error("Gallery response is not an array:", res.data);
            setGallery([]);
        }
    } catch (err) {
        console.error("Failed to fetch gallery", err);
    }
  }

  useEffect(() => {
    fetchGallery();
    // Poll gallery every 10 seconds
    const interval = setInterval(fetchGallery, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleGenerateScript = async () => {
    if (!topic) return alert("Please enter a topic");
    try {
      setLoading(true)
      setScript('') 
      
      const response = await fetch('http://localhost:5000/api/gemini/long-script', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ topic, parts: 20 }) 
      });

      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      
      while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          setScript(prev => prev + decoder.decode(value, { stream: true }));
      }
    } catch (err) {
      alert("Error generating script: " + err.message)
    } finally {
      setLoading(false)
    }
  }

  const uploadFileToServer = async (file, type) => {
      const formData = new FormData();
      formData.append('type', type);
      formData.append('file', file);
      const res = await axios.post('http://localhost:5000/api/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
      });
      return res.data.filename;
  }

  const handleGenerateVideo = async () => {
      try {
          // Note: "topic" is strictly for script generation now, unless used as fallback for filename.
          // But user wants independence. 
          // We still need a "topic" or some identifier for the video generation log if any, 
          // but strictly speaking we only need audio/image.
          
          if (!audioFile || !imageFile) {
              return alert("Please provide Audio and Image at minimum.");
          }
          
          setGeneratingVideo(true);
          
          // Upload files
          const audioName = await uploadFileToServer(audioFile, 'audio');
          const imageName = await uploadFileToServer(imageFile, 'image');
          let musicName = null;
          if (musicFile) {
              musicName = await uploadFileToServer(musicFile, 'audio');
          }
          
          // Create Video
          await axios.post('http://localhost:5000/api/video/create', {
              topic: videoTitle || topic || "untitled", // Use custom title, then topic, then default
              audioFilename: audioName, 
              imageFilename: imageName,
              musicFilename: musicName,
              musicVolume: parseFloat(musicVolume),
              customFilename: videoTitle // Pass explicit custom filename
          });
          
          // Refresh gallery after short delay
          setTimeout(fetchGallery, 2000);
          alert("Video generation started! It will appear in the gallery below when done.");
          
      } catch (err) {
          console.error(err);
          alert("Error creating video: " + (err.response?.data?.error || err.message));
      } finally {
          setGeneratingVideo(false);
      }
  }

  const handleUploadYouTube = async (filename, title) => {
      if (!confirm(`Ready to upload "${title}" to YouTube? This will define metadata automatically.`)) return;
      
      try {
          setUploadingId(filename);
          // Use the filename (minus extension) as the default title for the upload metadata generation
          const defaultTitle = filename.replace(/\.[^/.]+$/, "").replace(/_/g, " ");
          
          const res = await axios.post('http://localhost:5000/api/youtube/upload', {
              videoFilename: filename,
              title: title || defaultTitle, 
              description: script || "Generated Video", 
              privacy: 'public'
          });
          
          if (res.data.success) {
              alert(`Upload Successful!\nLink: ${res.data.result.url}`);
          }
      } catch (err) {
           console.error(err);
           alert("Upload failed: " + (err.response?.data?.error || err.message));
      } finally {
          setUploadingId(null);
      }
  }

  const handleDeleteVideo = async (filename) => {
      if (!confirm(`Are you sure you want to delete "${filename}"?`)) return;
      try {
          await axios.delete(`http://localhost:5000/api/gallery/${filename}`);
          fetchGallery(); // Refresh gallery
      } catch (err) {
          console.error(err);
          alert("Failed to delete video: " + (err.response?.data?.error || err.message));
      }
  }

  return (
    <div className="container">
      <header className="header">
        <h1>✨ AI Video Studio</h1>
        <p>Professional content generation pipeline</p>
      </header>
      
      <div className="card">
        <h2>1. Script Generation (Independent)</h2>
        <div className="form-group">
            <label>Video Topic</label>
            <input 
                type="text" 
                value={topic} 
                onChange={(e) => setTopic(e.target.value)} 
                placeholder="e.g. The Philosophy of Stoicism"
            />
        </div>
        <button 
            className="btn btn-primary" 
            onClick={handleGenerateScript} 
            disabled={loading}
        >
            {loading ? 'Generating...' : 'Generate Script'}
        </button>
        
        {script && (
            <div className="form-group" style={{marginTop: '1.5rem'}}>
                <label>Generated Script</label>
                <textarea 
                    value={script} 
                    onChange={(e) => setScript(e.target.value)}
                    style={{minHeight: '200px', fontFamily: 'monospace'}}
                />
            </div>
        )}
      </div>

      <div className="card">
        <h2>2. Media Assets & Video Creation</h2>
        <div className="form-group">
            <label>Video Title / Filename (Required for Local Save)</label>
            <input 
                type="text" 
                value={videoTitle} 
                onChange={(e) => setVideoTitle(e.target.value)} 
                placeholder="e.g. Stoicism_Part_1"
            />
        </div>

        <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem'}}>
            <div className="file-upload">
                <label>Voiceover Audio</label>
                <input type="file" onChange={(e) => setAudioFile(e.target.files[0])} accept="audio/*" />
            </div>
            <div className="file-upload">
                <label>Background Image</label>
                <input type="file" onChange={(e) => setImageFile(e.target.files[0])} accept="image/*" />
            </div>
        </div>
        
        <div style={{marginTop: '1.5rem', borderTop: '1px solid var(--glass-border)', paddingTop: '1.5rem'}}>
             <h3>Background Music (Optional)</h3>
             <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem', alignItems: 'center'}}>
                <div className="file-upload">
                    <label>Music File</label>
                    <input type="file" onChange={(e) => setMusicFile(e.target.files[0])} accept="audio/*" />
                </div>
                <div>
                    <label>Volume: {Math.round(musicVolume * 100)}%</label>
                    <input 
                        type="range" 
                        min="0" 
                        max="1" 
                        step="0.05" 
                        value={musicVolume} 
                        onChange={(e) => setMusicVolume(e.target.value)} 
                    />
                </div>
             </div>
        </div>

        <button 
            className="btn btn-primary" 
            style={{marginTop: '2rem', width: '100%', fontSize: '1.2rem'}}
            onClick={handleGenerateVideo}
            disabled={generatingVideo}
        >
            {generatingVideo ? 'Rendering Video...' : 'Create Video'}
        </button>
      </div>
      
      <div className="card">
        <h2 style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            3. Video Gallery
            <button className="btn btn-sm" onClick={fetchGallery} style={{background: 'var(--bg-secondary)'}}>Refresh</button>
        </h2>
        
        {(!gallery || gallery.length === 0) ? (
            <p style={{textAlign: 'center', color: 'var(--text-secondary)'}}>No videos generated yet.</p>
        ) : (
            <div className="gallery-grid">
                {Array.isArray(gallery) && gallery.map((vid) => (
                    <div key={vid.filename} className="video-card">
                        <div className="video-preview">
                            <video src={`http://localhost:5000${vid.url}`} controls />
                        </div>
                        <div className="video-info">
                            <div className="video-title" title={vid.filename}>{vid.filename}</div>
                            <div className="video-meta">
                                <span>{(vid.size / 1024 / 1024).toFixed(1)} MB</span>
                                <span>{new Date(vid.createdAt).toLocaleDateString()}</span>
                            </div>
                            <div style={{display: 'flex', gap: '0.5rem'}}>
                                <button 
                                    className="btn btn-upload" 
                                    style={{flex: 1}}
                                    onClick={() => handleUploadYouTube(vid.filename, topic || "My Video")}
                                    disabled={uploadingId === vid.filename}
                                >
                                    {uploadingId === vid.filename ? 'Uploading...' : 'Upload'}
                                </button>
                                <button 
                                    className="btn" 
                                    style={{background: '#ef4444', color: 'white', padding: '0.5rem'}}
                                    onClick={() => handleDeleteVideo(vid.filename)}
                                    title="Delete Video"
                                >
                                    🗑️
                                </button>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        )}
      </div>

    </div>
  )
}

export default App
