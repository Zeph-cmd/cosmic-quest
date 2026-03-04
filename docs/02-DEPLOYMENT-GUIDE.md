# Cosmic Quest — Deployment Guide

> **Version:** 1.0.0  
> **Date:** March 3, 2026  

---

## Quick Reference

| Platform | Method | Build Tool |
|---|---|---|
| **Web (self-hosted)** | Upload HTML/JS/CSS/MP3 | None (static files) |
| **CrazyGames** | Zip & upload | CG Developer Portal |
| **Android (Play Store)** | Capacitor + Android Studio | Gradle |
| **iOS (App Store)** | Capacitor + Xcode | Xcode Archive |

---

## 1. How to Build Web Version

### Steps
1. No build step — the game is pure HTML/JS/CSS
2. Files needed:
   - `index.html`
   - `game.js`
   - `style.css`
   - All `.mp3` sound files

### Hosting Options
- **Simple:** Upload to any web host (Netlify, Vercel, GitHub Pages, cPanel)
- **With Leaderboard:** Deploy `server.py` on a VPS (e.g., DigitalOcean, Heroku, Railway)
  ```bash
  python server.py   # Runs on port 8080
  ```

### Checklist ✅
- [ ] All files uploaded to web host
- [ ] HTTPS enabled (required for modern browsers)
- [ ] Test on Chrome, Firefox, Safari, Edge
- [ ] Test on mobile browsers (touch input)
- [ ] Server deployed for leaderboard (if needed)

---

## 2. How to Build CrazyGames Version

### Prerequisites
- CrazyGames Developer Account: https://developer.crazygames.com

### Steps
1. **Prepare files:**
   ```
   cosmic-quest/
   ├── index.html
   ├── game.js
   ├── style.css
   ├── jump-correct.mp3
   ├── jump-igotthis.mp3
   ├── ... (all .mp3 files)
   ```

2. **Important:** The CrazyGames SDK script tag is already in `index.html`:
   ```html
   <script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>
   ```

3. **Leaderboard note:** CrazyGames games are self-contained. Remove or disable the `/api/` calls in `game.js` (the fetch calls will silently fail — game still works).

4. **Zip the folder:**
   ```bash
   # In the CCI directory:
   Compress-Archive -Path index.html, game.js, style.css, *.mp3 -DestinationPath cosmic-quest.zip
   ```

5. **Upload to CrazyGames:**
   - Go to https://developer.crazygames.com
   - Create New Game → Upload HTML5 → Upload `cosmic-quest.zip`
   - Fill in metadata (see "Required Assets" below)

6. **Test in CrazyGames QA environment** before publishing

### Where CrazyGames SDK is Integrated
In `game.js`, the `Platform` object handles:
- `Platform.gameplayStart()` — called when game begins (required by CG)
- `Platform.gameplayStop()` — called when game ends (required by CG)
- `Platform.showInterstitial()` — midgame ad on game-over
- `Platform.showRewarded()` — rewarded ad (for future features like extra life)
- `Platform.submitCGScore()` — triggers `happytime()` for good scores

### Checklist ✅
- [ ] CrazyGames SDK script in index.html
- [ ] gameplayStart/gameplayStop events firing correctly
- [ ] Interstitial ads working in CG QA
- [ ] No server-side dependencies (leaderboard optional)
- [ ] Game tested in CG sandbox environment
- [ ] Music/SFX play without user gesture issues
- [ ] Game metadata submitted (name, description, screenshots, icon)

---

## 3. How to Build Android Version

### Prerequisites
- **Node.js 18+** installed
- **Android Studio** installed (with SDK 33+)
- **JDK 17** installed

### Step-by-Step

```bash
# 1. Navigate to project folder
cd C:\Users\LENOVO\Desktop\CCI

# 2. Initialize npm
npm init -y

# 3. Install Capacitor
npm install @capacitor/core @capacitor/cli

# 4. Initialize Capacitor
npx cap init "Cosmic Quest" "org.christcosmopolitan.cosmicquest" --web-dir .

# 5. Add Android platform
npx cap add android

# 6. Copy web files to Android project
npx cap copy android

# 7. Open in Android Studio
npx cap open android
```

### In Android Studio:
1. Let Gradle sync complete
2. Update `android/app/src/main/AndroidManifest.xml` if needed
3. Set app icon in `android/app/src/main/res/`
4. Build → Generate Signed APK/AAB
5. Upload AAB to Google Play Console

### AdMob Integration (Android)
```bash
# Install AdMob plugin
npm install @capacitor-community/admob
npx cap sync android
```

Then in `game.js`, replace the `TODO` placeholders in `Platform.showInterstitial()` and `Platform.showRewarded()` with actual AdMob calls. Ad unit IDs to configure:

```javascript
// Interstitial
adId: 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY'

// Rewarded
adId: 'ca-app-pub-XXXXXXXXXXXXXXXX/ZZZZZZZZZZ'

// Banner
adId: 'ca-app-pub-XXXXXXXXXXXXXXXX/WWWWWWWWWW'
```

### Checklist ✅
- [ ] Node.js and Android Studio installed
- [ ] Capacitor initialized with `--web-dir .`
- [ ] `npx cap copy android` completed
- [ ] App icon added (512x512 PNG required)
- [ ] Splash screen configured
- [ ] AdMob plugin installed and configured
- [ ] Signing key created for release build
- [ ] AAB file generated and tested
- [ ] Privacy policy URL prepared
- [ ] Google Play Console listing created

---

## 4. How to Build iOS Version (App Store)

### Prerequisites
- **macOS** with Xcode 15+
- **Apple Developer Account** ($99/year)
- **Node.js 18+**

### Step-by-Step

```bash
# Same initial steps as Android, then:
npx cap add ios
npx cap copy ios
npx cap open ios
```

### In Xcode:
1. Select your Development Team
2. Set Bundle Identifier: `org.christcosmopolitan.cosmicquest`
3. Configure app icons (see "Required Assets")
4. Product → Archive → Distribute to App Store

### AdMob Integration (iOS)
```bash
npm install @capacitor-community/admob
npx cap sync ios
```
Add to `ios/App/App/Info.plist`:
```xml
<key>GADApplicationIdentifier</key>
<string>ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY</string>
```

### Checklist ✅
- [ ] macOS + Xcode 15+ available
- [ ] Apple Developer Account active
- [ ] Capacitor iOS platform added
- [ ] Signing and provisioning profiles set
- [ ] App icon set (1024x1024 required)
- [ ] Launch storyboard / splash screen configured
- [ ] AdMob plugin installed (if using ads)
- [ ] App Transport Security allows HTTPS
- [ ] Privacy policy URL added
- [ ] TestFlight build tested
- [ ] App Store Connect listing created

---

## 5. Required Assets for Store Submissions

### Google Play Store

| Asset | Spec |
|---|---|
| App Icon | 512 × 512 PNG (RGBA, no rounded corners) |
| Feature Graphic | 1024 × 500 PNG |
| Screenshots | Min 2, phone + tablet (16:9 or 9:16) |
| Short Description | Max 80 chars |
| Full Description | Max 4000 chars |
| Privacy Policy URL | Required |
| Content Rating | Complete IARC questionnaire |

### Apple App Store

| Asset | Spec |
|---|---|
| App Icon | 1024 × 1024 PNG (no alpha, no rounded corners) |
| iPhone Screenshots | 6.7" (1290×2796) and 5.5" (1242×2208) |
| iPad Screenshots | 12.9" (2048×2732) |
| App Preview Video | Optional, 15–30 sec |
| Description | Max 4000 chars |
| Privacy Policy URL | Required |
| Age Rating | Complete Apple questionnaire |

### CrazyGames

| Asset | Spec |
|---|---|
| Thumbnail | 512 × 340 PNG |
| Game Icon | 256 × 256 PNG |
| Description | Short + long text |
| Tags/Categories | puzzle, runner, educational |
| Orientation | Landscape recommended |

---

## 6. Where to Integrate AdMob

### In `game.js` — Platform Object

The `Platform` object has **ready-made placeholders** for AdMob. Search for `TODO` comments:

1. **Interstitial** — `Platform.showInterstitial()` (line with `TODO: Plug AdMob interstitial`)
2. **Rewarded** — `Platform.showRewarded()` (line with `TODO: AdMob rewarded ad`)
3. **Banner** — `Platform.showBanner()` (line with `TODO: AdMob banner`)

### When Ads Show:
| Ad Type | Trigger Point |
|---|---|
| Interstitial | `endGame()` — on every game-over |
| Banner | `endGame()` — on game-over screen; hidden on `startGame()` |
| Rewarded | Not yet triggered — add button for "Extra Life" or "2x Score" |

### Recommended Ad Unit IDs (get from AdMob console):
```
Interstitial: ca-app-pub-XXXXXXXXXXXXXXXX/INTERSTITIAL_ID
Rewarded:     ca-app-pub-XXXXXXXXXXXXXXXX/REWARDED_ID
Banner:       ca-app-pub-XXXXXXXXXXXXXXXX/BANNER_ID
```

---

## 7. Where to Integrate CrazyGames SDK

Already integrated. The `Platform` object auto-detects CrazyGames via:
```javascript
isCrazyGames: !!(window.CrazyGames && window.CrazyGames.SDK)
```

### SDK Events Already Hooked:
- `gameplayStart()` → fires when player hits "Start Quest"
- `gameplayStop()` → fires when game ends (death or victory)
- `ad.requestAd("midgame")` → interstitial on game-over
- `ad.requestAd("rewarded")` → rewarded ad placeholder
- `game.happytime()` → fires on high scores

### CrazyGames Compliance Checklist ✅
- [x] SDK script tag in HTML
- [x] gameplayStart/Stop events
- [x] Midgame ad integration
- [x] No external server requirement (leaderboard fallback)
- [x] Responsive design (works at any aspect ratio)
- [x] Touch + keyboard controls
- [ ] Test in CrazyGames QA sandbox

---

## 8. Environment-Specific Notes

### CrazyGames
- Remove or stub the `/api/` fetch calls (leaderboard won't work on CG)
- CG provides their own score tracking if needed
- Make sure no external domains are loaded (fonts, analytics)

### Capacitor (Native)
- The `capacitor.js` script tag in `index.html` is commented out — **uncomment it** after `npx cap init`
- Set `"server": { "url": "" }` in `capacitor.config.json` to use local files
- For API calls on native, either:
  - Bundle a lightweight local server (SQLite via Capacitor plugin)
  - Use a remote API endpoint
  - Disable leaderboard on native builds

### Web (Self-Hosted)
- Deploy `server.py` behind a reverse proxy (nginx) for production
- Or replace with a Node.js / serverless API
- Enable CORS if serving from a different domain
