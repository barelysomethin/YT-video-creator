import React, { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { UploadCloud, Music, Image as ImageIcon } from 'lucide-react';

export default function MediaUpload({ onUpload }) {
  // We'll have two dropzones or one that accepts both?
  // Requirements say: 1 Audio, 1 Visual (Image/GIF)
  // Let's make two separate drop areas for clarity.

  return (
    <div className="card fade-in">
      <h2>3. Upload Media</h2>
      <div className="upload-grid">
         <SingleUpload 
            type="audio" 
            accept={{'audio/*': ['.mp3', '.wav']}} 
            icon={<Music />}
            label="Drop Audio (MP3/WAV)"
            onFile={(file) => onUpload('audio', file)}
         />
         <SingleUpload 
            type="image" 
            accept={{'image/*': ['.jpg', '.png', '.gif']}} 
            icon={<ImageIcon />}
            label="Drop Image/GIF"
            onFile={(file) => onUpload('image', file)}
         />
      </div>
    </div>
  );
}

function SingleUpload({ type, accept, icon, label, onFile }) {
    const [fileName, setFileName] = React.useState(null);

    const onDrop = useCallback(acceptedFiles => {
        if (acceptedFiles?.length > 0) {
            const file = acceptedFiles[0];
            setFileName(file.name);
            onFile(file);
        }
    }, [onFile]);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({ 
        onDrop, 
        accept, 
        maxFiles: 1 
    });

    return (
        <div {...getRootProps()} className={`dropzone ${isDragActive ? 'active' : ''}`}>
            <input {...getInputProps()} />
            <div className="icon">{icon}</div>
            <p>{fileName || label}</p>
        </div>
    );
}
