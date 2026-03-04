# Cosmic Quest — Technical Documentation

> **Version:** 1.0.0  
> **Date:** March 3, 2026  
> **Engine:** Custom HTML5 Canvas (vanilla JavaScript)  
> **Language versions:** JavaScript ES2020+, Python 3.8+, HTML5, CSS3  

---

## 1. Engine Overview

Cosmic Quest uses a **custom-built HTML5 Canvas 2D game engine** — no external frameworks (no Phaser, no Unity, no Godot). The entire game runs in the browser using:

| Technology | Role |
|---|---|
| **HTML5 Canvas** | Rendering (2D context) |
| **Vanilla JavaScript** | Game logic, physics, input handling, state management |
| **CSS3** | UI overlays (start screen, game-over, pause, scroll reading) |
| **Python (stdlib)** | Local dev server with SQLite REST API for leaderboard |

### Why Custom Engine?
- Zero dependencies = full portability
- Ships as pure HTML/CSS/JS = instant deploy to CrazyGames, itch.io, any web host
- Wraps in Capacitor for App Store / Play Store with zero engine overhead

---

## 2. Language & Runtime Versions

| Component | Version |
|---|---|
| JavaScript | ES2020+ (async/await, optional chaining) |
| Python | 3.8+ (server only, f-strings) |
| HTML | 5.0 |
| CSS | 3.0 |
| Capacitor (for native) | 5.x or 6.x (not yet installed) |
| CrazyGames SDK | v3 (loaded via CDN) |

---

## 3. Folder Structure

```
CCI/
├── index.html          # Main HTML — game UI, overlays, HUD
├── game.js             # Full game engine + sermon data (single file)
├── style.css           # All styling — HUD, overlays, animations
├── server.py           # Local dev server (Python, stdlib only)
├── cosmicquest.db      # SQLite database (auto-created by server.py)
├── docs/
│   ├── 01-TECHNICAL-DOCUMENTATION.md       # This file
│   ├── 02-DEPLOYMENT-GUIDE.md              # Build & deploy checklist
│   ├── 03-CONTENT-STRUCTURE.md             # Sermon system explained
│   └── 04-OWNERSHIP-HANDOVER.md            # Ownership & access info
├── jump-correct.mp3    # SFX files (optional, loaded by game.js)
├── jump-igotthis.mp3
├── jump-applepay.mp3
├── mission-successful.mp3
├── hit-ahh.mp3
├── warn-eww.mp3
├── warn-moment.mp3
├── warn-jesus.mp3
├── warn-tellsomething.mp3
├── over-gey.mp3
├── over-spongebob.mp3
├── over-akrobeto.mp3
├── over-wetin.mp3
├── over-rizzbot.mp3
├── win-omg.mp3
├── win-problems.mp3
├── win-juju.mp3
└── tie-mumu.mp3
```

### File Responsibilities

| File | Lines (approx) | What it does |
|---|---|---|
| `index.html` | ~210 | DOM structure: start screen, pause, scroll-read, game-over, HUD, canvas |
| `game.js` | ~3500 | **Everything**: Platform detection, sermon bank (19 sermons), physics, rendering, spawning, collision, scoring, leaderboard API, scroll system |
| `style.css` | ~380 | Visual design for all overlays, HUD, animations, responsive layout |
| `server.py` | ~145 | Python HTTP server serving static files + `/api/leaderboard`, `/api/score`, `/api/history` |

---

## 4. How to Run Locally

### Prerequisites
- **Python 3.8+** installed and on PATH
- A modern browser (Chrome, Edge, Firefox, Safari)

### Steps

```bash
# 1. Open terminal in the CCI folder
cd C:\Users\LENOVO\Desktop\CCI

# 2. Start the server
python server.py

# 3. Open in browser
# Navigate to: http://localhost:8080
```

The server will:
- Auto-create `cosmicquest.db` (SQLite) on first run
- Serve all static files (HTML, JS, CSS, audio)
- Handle REST API for leaderboard at `/api/leaderboard`, `/api/score`, `/api/history`

### Running Without the Server (Static)
You can simply open `index.html` in a browser. Leaderboard/save-score won't work (requires the Python API), but the game itself plays fine.

---

## 5. How to Build / Export

### A. Web (Self-Hosted / itch.io)
Simply upload these files to any web server:
- `index.html`
- `game.js`
- `style.css`
- All `.mp3` files

No build step needed — it's raw HTML/JS/CSS.

### B. CrazyGames
1. Zip the above files into `cosmic-quest.zip`
2. Upload via [CrazyGames Developer Portal](https://developer.crazygames.com)
3. The CrazyGames SDK `<script>` is already in `index.html`
4. The `Platform` object in `game.js` auto-detects CrazyGames and hooks into their ad/event API

### C. App Store / Play Store (via Capacitor)
```bash
# 1. Install Node.js (LTS) if not installed

# 2. Initialize npm project
npm init -y

# 3. Install Capacitor
npm install @capacitor/core @capacitor/cli

# 4. Init Capacitor
npx cap init "Cosmic Quest" "org.christcosmopolitan.cosmicquest" --web-dir .

# 5. Add platforms
npx cap add ios      # For App Store
npx cap add android  # For Play Store

# 6. Copy web files to native project
npx cap copy

# 7. Open in IDE
npx cap open ios      # Opens Xcode
npx cap open android  # Opens Android Studio

# 8. Build & sign in Xcode / Android Studio
```

### D. Android APK (Quick Build)
```bash
npx cap copy android
cd android
./gradlew assembleRelease
# APK at: android/app/build/outputs/apk/release/
```

### E. iOS IPA
- Open in Xcode via `npx cap open ios`
- Select your signing team
- Archive → Distribute to App Store

---

## 6. Game Configuration

All game constants are defined at the top of `game.js`:

```javascript
/* ── Constants ─────────────────────────────────────────── */
const GRAVITY           = 0.6;     // Gravity acceleration
const JUMP_FORCE        = -13;     // Initial jump velocity
const DOUBLE_JUMP_FORCE = -11;     // Second jump velocity
const MAX_JUMPS         = 2;       // Max consecutive jumps
const SLIDE_DURATION    = 500;     // Slide length in ms
const BASE_SPEED        = 3;       // Starting game speed
const SPEED_PER_LEVEL   = 0.5;     // Speed increase per level
const MAX_LIVES         = 3;       // Hearts / lives
const INVINCIBLE_MS     = 1500;    // Invincibility after hit (ms)
const GROUND_OFFSET     = 80;      // Ground height from bottom
```

### Color Palettes (per level)
Each of the 9 levels has a unique color palette defined in `PALETTES[]`:
```javascript
const PALETTES = [
  { sky:"#87CEEB", ground:"#8B5E3C", mountains:"#a9d18e", player:"#FF6B35" }, // Level 1
  // ... 8 more palettes
];
```

### API Server Config
In `server.py`:
```python
PORT = 8080
DB_PATH = "cosmicquest.db"
```

---

## 7. How the Sermon System Works

### Overview
The sermon system is the **core content engine** of Cosmic Quest. Instead of generic collectibles, players collect **scroll items** that contain sermon messages from Christ Cosmopolitan church.

### Architecture

```
SERMON_BANK (array in game.js)
├── Sermon 0: "The Name on the Cross"          → 26 messages
├── Sermon 1: "Identity, Truth & Discernment"   → 26 messages
├── Sermon 2: "Christ, Rank & Spiritual Evidence"→ 28 messages
├── ...
└── Sermon 18+: (expandable)

Each sermon has:
  {
    title: "Sermon Title",
    messages: [
      { section: "Category", text: "Message content...", verse: "John 3:16" },
      ...
    ]
  }
```

### How it Works In-Game
1. When a game starts, `pickSermonForLevel(level)` is called
2. It reads the sermon history from `localStorage` (`cosmicquest_sermon_hist`)
3. It picks the **next unplayed sermon** in rotation for that level
4. The sermon's messages become the scroll items that spawn during gameplay
5. Each scroll collected shows the message text + verse reference
6. Collecting ALL scrolls in a sermon triggers a **victory ending**

### Sermon Selection Logic
```
Level 1 → picks next sermon from bank (cycles: 0, 1, 2, ..., N, 0, 1, ...)
Level 2 → independent cycle for level 2
...
Level 9 → independent cycle for level 9
```

Each level maintains its own position in the rotation, stored in localStorage:
```json
{ "lv1": 5, "lv2": 0, "lv3": 12 }
```

---

## 8. How Levels Rotate Messages

- Each level has its own **sermon cycle counter** stored in localStorage
- When a level is played, it advances to the next sermon index: `(lastIdx + 1) % SERMON_BANK.length`
- This means playing Level 1 ten times will cycle through sermons 0→1→2→...→9→0...
- Playing Level 3 independently cycles its own counter
- **All levels share the same `SERMON_BANK`** — the rotation is independent per level
- The total scrolls per run = `activeSermon.messages.length` (varies per sermon, typically 26–40)

---

## 9. Where to Plug In Audio

### Current Sound System
Sounds are defined in `game.js` in the `SFX` object:

```javascript
const SFX = {
  jumpSuccess : [snd("jump-correct.mp3"), ...],  // Played on obstacle clear
  hit         : [snd("hit-ahh.mp3")],             // Played on collision
  warn        : [snd("warn-eww.mp3"), ...],       // Played at 1 life left
  overMock    : [snd("over-gey.mp3"), ...],        // Game-over (score dropped)
  overWin     : [snd("win-omg.mp3"), ...],         // Game-over (score improved)
  overTie     : [snd("tie-mumu.mp3")],             // Game-over (same score)
};
```

### To Add New SFX
1. Drop the `.mp3` file in the project root
2. Add it to the appropriate array in `SFX`:
   ```javascript
   jumpSuccess: [snd("jump-correct.mp3"), snd("your-new-sound.mp3")],
   ```
3. The engine will randomly pick one from the array each time

### To Add Background Music
```javascript
// Add after SFX definition:
const BGM = new Audio("bgm-track.mp3");
BGM.loop = true;
BGM.volume = 0.3;

// In startGame():
BGM.play().catch(()=>{});

// In endGame():
BGM.pause();
```

### To Add Scroll-Collect Sound
```javascript
// Add to SFX:
scrollCollect: [snd("scroll-pickup.mp3")],

// In the scroll collision handler (search "s.collected=true"):
playRandom(SFX.scrollCollect);
```

---

## 10. Platform Detection Layer

The `Platform` object in `game.js` provides unified cross-platform support:

| Method | CrazyGames | Capacitor (Native) | Web |
|---|---|---|---|
| `showInterstitial()` | CG midgame ad | AdMob interstitial (TODO) | No-op |
| `showRewarded()` | CG rewarded ad | AdMob rewarded (TODO) | Returns false |
| `showBanner()` | N/A | AdMob banner (TODO) | No-op |
| `gameplayStart()` | CG gameplay event | No-op | No-op |
| `gameplayStop()` | CG gameplay event | No-op | No-op |
| `vibrate(ms)` | N/A | Haptics plugin | navigator.vibrate |
| `unlockAudio()` | Yes | Yes | Yes |
| `applySafeArea()` | No-op | Applies env() insets | No-op |

All platform calls are **safe no-ops** when the SDK is unavailable. Zero crashes.

---

## 11. Database Schema

The SQLite database (`cosmicquest.db`) has one table:

```sql
CREATE TABLE scores (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    player_name       TEXT    NOT NULL,
    score             INTEGER NOT NULL,
    level             INTEGER NOT NULL DEFAULT 1,
    scrolls_collected INTEGER DEFAULT 0,
    obstacles_cleared INTEGER DEFAULT 0,
    best_combo        INTEGER DEFAULT 0,
    played_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### API Endpoints

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/leaderboard` | — | Top 20 scores |
| GET | `/api/history?name=X` | — | Last 50 games for player X |
| POST | `/api/score` | `{name, score, level, scrolls, cleared, combo}` | `{status:"ok"}` |

---

## 12. Key Functions Reference

| Function | Location | Purpose |
|---|---|---|
| `Platform.init()` | Top of game.js | Detect CrazyGames / Capacitor / Web |
| `startGame()` | game.js | Reset state, pick sermon, begin loop |
| `endGame(victory)` | game.js | Stop loop, show ads, trigger review |
| `loop(ts)` | game.js | Main game loop (requestAnimationFrame) |
| `draw()` | game.js | Canvas rendering |
| `pickSermonForLevel(level)` | game.js | Sermon rotation logic |
| `spawnObstacle(now)` | game.js | Obstacle generation |
| `spawnScroll(now)` | game.js | Scroll item generation |
| `hitObstacle()` | game.js | Collision handler |
| `showScrollReview()` | game.js | Post-game scroll reading UI |
| `saveScore()` | game.js | POST to leaderboard API |
| `init_db()` | server.py | Create SQLite table |
