import React from 'react';

export default function ScriptDisplay({ script, setScript }) {
    if (!script) return null;

    return (
        <div className="card fade-in">
            <h2>2. Review Script</h2>
            <textarea 
                value={script} 
                onChange={(e) => setScript(e.target.value)}
                rows={15}
                placeholder="Generated script will appear here..."
            />
        </div>
    );
}
