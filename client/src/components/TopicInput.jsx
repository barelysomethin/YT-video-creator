import React from 'react';

export default function TopicInput({ topic, setTopic, handleGenerate, loading }) {
  return (
    <div className="card">
      <h2>1. Topic & Script</h2>
      <div className="input-group">
        <input 
          type="text" 
          value={topic} 
          onChange={(e) => setTopic(e.target.value)} 
          placeholder="Enter video topic..."
        />
        <button onClick={handleGenerate} disabled={loading}>
          {loading ? 'Generating...' : 'Generate Script'}
        </button>
      </div>
    </div>
  );
}
