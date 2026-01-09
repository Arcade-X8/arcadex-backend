const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const axios = require('axios');
require('dotenv').config();

const app = express();

// 1. CORS Configuration (Allows your Firebase App to talk to this Server)
app.use(cors({
    origin: [
        "http://localhost:3000",                // For local testing
        "https://arcadex-online-4c63a.web.app", // Your deployed Firebase App
        "https://arcadex-online-4c63a.firebaseapp.com"
    ],
    credentials: true
}));

app.use(express.json());

// 2. Database Connection
// Uses the Render Environment Variable if available, otherwise your hardcoded string
const MONGO_URI = process.env.MONGO_URI || "mongodb+srv://arcadexonline_db_user:0M6JeTi2SbjpnqxS@4rcade.eeefoau.mongodb.net/?appName=4RCADE";

mongoose.connect(MONGO_URI)
  .then(() => console.log('✅ MongoDB Connected'))
  .catch(err => console.error('❌ DB Error:', err));

// 3. The Game Model
const GameSchema = new mongoose.Schema({
  title: String,
  image: String,
  url: String, 
  category: String,
  description: String,
  plays: { type: Number, default: 0 }
});
const Game = mongoose.model('Game', GameSchema);

// 4. API Route: Get All Games
// Note: No authentication middleware here (public access)
app.get('/api/games', async (req, res) => {
  try {
    const games = await Game.find();
    res.json(games);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4.5. NEW ROUTE: Get Single Game (Crucial for playing!)
app.get('/api/games/:id', async (req, res) => {
  try {
    const game = await Game.findById(req.params.id);
    if (!game) return res.status(404).json({ error: "Game not found" });
    res.json(game);
  } catch (err) {
    res.status(500).json({ error: "Error fetching game" });
  }
});

// 5. IMPORT ROUTE (GameMonetize + Fallback)
app.get('/import-games', async (req, res) => {
  try {
    console.log("📡 Connecting to GameMonetize Network...");
    
    // API URL: GameMonetize Feed
    const FEED_URL = "https://gamemonetize.com/rss.php?format=json&category=All&type=html5&amount=50";

    const response = await axios.get(FEED_URL, { timeout: 10000 });
    const rawData = response.data;

    let gameList = [];

    // Parse GameMonetize Structure
    if (Array.isArray(rawData)) {
      gameList = rawData;
    } else if (rawData && Array.isArray(rawData.games)) { 
       gameList = rawData.games;
    }

    // --- FALLBACK: IF API FAILS, USE MANUAL DATA ---
    if (!gameList || gameList.length === 0) {
      console.log("⚠️ API returned 0 games. Activating EMERGENCY FALLBACK...");
      
      const fallbackGames = [
        { title: "Temple Run 2", category: "Action", image: "https://img.poki.com/cdn-cgi/image/quality=78,width=600,height=600,fit=cover,f=auto/653282211974d66766795f4666324905.png", url: "https://poki.com/en/g/temple-run-2" },
        { title: "Subway Surfers", category: "Runner", image: "https://img.poki.com/cdn-cgi/image/quality=78,width=600,height=600,fit=cover,f=auto/b5bd454655455f69041263071cc5b821.png", url: "https://poki.com/en/g/subway-surfers" },
        { title: "Venge.io", category: "Shooter", image: "https://img.poki.com/cdn-cgi/image/quality=78,width=600,height=600,fit=cover,f=auto/8e31e967676675406085523865662709.png", url: "https://poki.com/en/g/venge-io" },
        { title: "Stickman Hook", category: "Skill", image: "https://img.poki.com/cdn-cgi/image/quality=78,width=600,height=600,fit=cover,f=auto/653282211974d66766795f4666324905.png", url: "https://poki.com/en/g/stickman-hook" },
        { title: "Moto X3M", category: "Racing", image: "https://img.poki.com/cdn-cgi/image/quality=78,width=600,height=600,fit=cover,f=auto/510b0e5132d20b22dc05c249a9092497.png", url: "https://poki.com/en/g/moto-x3m" },
      ];
      
      await Game.deleteMany({});
      await Game.insertMany(fallbackGames);
      console.log("✅ EMERGENCY IMPORT: Added 5 real games manually.");
      return res.json({ message: "Imported Fallback Games", count: 5 });
    }
    // ------------------------------------------------

    console.log(`📥 Found ${gameList.length} games. Importing...`);

    const cleanGames = gameList.map(game => ({
      title: game.title,
      image: game.thumb, 
      url: game.url,
      category: game.category || "Arcade",
      description: game.description || ""
    }));

    await Game.deleteMany({});
    await Game.insertMany(cleanGames);
    
    console.log(`✅ SUCCESS! Imported ${cleanGames.length} games from GameMonetize.`);
    res.json({ message: "Import Successful", count: cleanGames.length });

  } catch (err) {
    console.error("❌ ERROR:", err.message);
    res.status(500).json({ error: "Import Failed: " + err.message });
  }
});

// 6. Server Listener
// Vital: Use process.env.PORT for Render, fall back to 5000 for localhost
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));