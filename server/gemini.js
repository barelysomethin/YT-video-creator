const { GoogleGenerativeAI } = require("@google/generative-ai");
const fs = require('fs');
const path = require('path');

// Initialize Gemini
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function generateScript(topic) {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash"});
    const prompt = `Write a engaging, long-form YouTube video script about: "${topic}". The script should be educational, detailed, and formatted for easy reading/narration.`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    // Save to file
    const filename = `${topic.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_${Date.now()}.txt`;
    const filePath = path.join(__dirname, '..', 'uploads', 'scripts', filename);
    
    fs.writeFileSync(filePath, text);

    return { text, filename, filePath };
  } catch (error) {
    console.error("Gemini API Error:", error);
    throw error;
  }
}

async function generateLongScript(topic, parts = 20, onChunk = null) {
  try {
    // Confirmed valid model via curl
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const chat = model.startChat();

    const initialPrompt = `i want you to generate me a 100000 characters long script on the topic of '${topic}', script should be plain without any headings or guidelines or any label , just send plain script as it should be ready to be fed into an ai voiceover , divide the topic into 20 parts each part having as many characters as possible in one response so that we can meet 100000 character length. i dont want any headings or anything apart from actual script, start writing from part 1 when i say continue , and write each next part when i say continue, dont start just now and i again stress on the character count of 100000`;

    await chat.sendMessage(initialPrompt);

    const filename = `${topic.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_long_${Date.now()}.txt`;
    const filePath = path.join(__dirname, '..', 'uploads', 'scripts', filename);

    // Create file initially
    fs.writeFileSync(filePath, '');

    let fullText = '';

    // AUTOMATED LOOP: Use a loop to send "continue" automatically for each part
    for (let i = 0; i < parts; i++) {
        console.log(`Generating part ${i + 1}/${parts} for topic: ${topic}`);
        
        let attempts = 0;
        const maxAttempts = 3;
        let partSuccess = false;

        while (attempts < maxAttempts && !partSuccess) {
            try {
                // Add a small delay before request to be nice to the API
                if (i > 0) {
                    await new Promise(resolve => setTimeout(resolve, 5000)); // 5s delay
                }

                // AUTOMATION: Send "continue" to trigger the next part generation
                const result = await chat.sendMessageStream("continue");
                
                for await (const chunk of result.stream) {
                    const chunkText = chunk.text();
                    const filtered = chunkText.replace(/[\*\(\)]/g, ""); // Basic cleanup
                    
                    fs.appendFileSync(filePath, filtered);
                    fullText += filtered;
                    
                    if (onChunk) {
                        onChunk(filtered);
                    }
                }
                
                // Add double newline after each part
                const separator = '\n\n';
                fs.appendFileSync(filePath, separator);
                fullText += separator;
                if (onChunk) {
                    onChunk(separator);
                }
                
                partSuccess = true;

            } catch (streamError) {
                 console.error(`Error in stream part ${i+1} (Attempt ${attempts + 1}):`, streamError);
                 
                 // Check if it's a rate limit error (429)
                 if (streamError.message.includes('429') || streamError.status === 429) {
                     const waitTime = (attempts + 1) * 60000; // Wait 1min, 2min, etc.
                     console.log(`Rate limit hit. Waiting ${waitTime/1000}s before retry...`);
                     if (onChunk) onChunk(`\n[System: Rate limit hit. Pausing for ${waitTime/1000}s...]\n`);
                     
                     await new Promise(resolve => setTimeout(resolve, waitTime));
                     attempts++;
                 } else {
                     // For other errors, maybe break or just retry once?
                     // If it's not a rate limit, it might be a model error.
                     // We'll increment attempts but wait less.
                     await new Promise(resolve => setTimeout(resolve, 5000));
                     attempts++;
                 }
            }
        }
        
        if (!partSuccess) {
            console.error(`Failed to generate part ${i+1} after ${maxAttempts} attempts.`);
            if (onChunk) onChunk(`\n[System: Failed to generate part ${i+1}. Stopping generation.]\n`);
            break; // Stop if a part completely fails
        }
    }

    return { filename, filePath, fullText };

  } catch (error) {
    console.error("Gemini Long Script Error:", error);
    throw error;
  }
}

async function generateYouTubeMetadata(topic) {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const prompt = `Generate an engaging, clickbaity YouTube video title and a very short, single-line video description for a video about: "${topic}". 
    
    Return the result in the following JSON format ONLY:
    {
        "title": "The Title Here",
        "description": "One line description here."
    }
    Valid JSON only. No newlines in description.`;

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    
    // Clean markdown code blocks if present
    const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
    
    return JSON.parse(cleanText);
  } catch (error) {
    console.error("Gemini Metadata Error:", error);
    // Fallback
    return {
        title: topic,
        description: `Video about ${topic}`
    };
  }
}

module.exports = { generateScript, generateLongScript, generateYouTubeMetadata };
