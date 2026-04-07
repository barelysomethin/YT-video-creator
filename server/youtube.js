const { google } = require('googleapis');
const fs = require('fs');
const path = require('path');

// Youtube Client Setup
// NOTE: This requires a valid credentials.json and token.json (or OAuth flow)
// For this MVP for a single user, we'll assume we can perform a local OAuth flow once to get the token.

const SCOPES = ['https://www.googleapis.com/auth/youtube.upload'];
const TOKEN_PATH = path.join(__dirname, '..', 'token.json');
const CREDENTIALS_PATH = path.join(__dirname, '..', 'credentials.json');

// This function would ideally be triggered via a route to start auth, 
// but for a local tool, we might need a manual setup step or a dedicated route.

async function uploadVideo(videoPath, title, description, privacyStatus = 'private') {
  try {
    const auth = await authorize();
    const service = google.youtube('v3');

    const fileSize = fs.statSync(videoPath).size;

    const res = await service.videos.insert({
      auth,
      part: 'snippet,status',
      requestBody: {
        snippet: {
          title: title,
          description: description,
        },
        status: {
          privacyStatus: privacyStatus, // 'private', 'unlisted', 'public'
        },
      },
      media: {
        body: fs.createReadStream(videoPath),
      },
    });

    return res.data;
  } catch (error) {
    console.error('Error uploading to YouTube:', error);
    throw error;
  }
}

// Authorization Helper (Simplified for local use)
// In a real app, this would be a proper OAuth callbacks flow. 
// For this local tool, we'll check for a saved token or guide the user.

async function authorize() {
  if (!fs.existsSync(CREDENTIALS_PATH)) {
    throw new Error("credentials.json not found. Please download it from Google Cloud Console.");
  }
  
  const content = fs.readFileSync(CREDENTIALS_PATH);
  const credentials = JSON.parse(content);
  // Support both installed and web client types
  const { client_secret, client_id, redirect_uris } = credentials.installed || credentials.web;
  
  const oAuth2Client = new google.auth.OAuth2(client_id, client_secret, redirect_uris[0]);

  if (fs.existsSync(TOKEN_PATH)) {
    const token = fs.readFileSync(TOKEN_PATH);
    oAuth2Client.setCredentials(JSON.parse(token));
    return oAuth2Client;
  } else {
    // If no token, we'd need to trigger the auth flow. 
    // For now, we will throw to indicate setup needed.
    throw new Error("Token not found. Please authenticate first via the dashboard.");
  }
}

module.exports = { uploadVideo, authorize };
