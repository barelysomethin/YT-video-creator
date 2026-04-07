import React from 'react';
import { Video, Share2 } from 'lucide-react';

export default function VideoControls({ onGenerateVideo, onUploadYouTube, videoUrl, generating, uploading, uploadResult }) {
  return (
    <div className="card fade-in">
      <h2>4. Produce & Publish</h2>
      
      <div className="controls">
        <button onClick={onGenerateVideo} disabled={generating} className="primary-btn">
           <Video className="btn-icon" />
           {generating ? 'Rendering Video...' : 'Create Video'}
        </button>

        {videoUrl && (
            <div className="video-preview">
                <h3>Preview</h3>
                <video src={videoUrl} controls width="100%" />
            
                <div className="upload-section">
                    <button onClick={onUploadYouTube} disabled={uploading} className="secondary-btn">
                        <Share2 className="btn-icon" />
                        {uploading ? 'Uploading...' : 'Upload to YouTube'}
                    </button>
                </div>
            </div>
        )}

        {uploadResult && (
            <div className="success-message">
                <p>✅ Uploaded Successfully!</p>
                <a href={`https://youtu.be/${uploadResult.id}`} target="_blank" rel="noreferrer">
                    Watch on YouTube
                </a>
            </div>
        )}
      </div>
    </div>
  );
}
