# Cosmic Quest — Ownership & Handover Document

> **Version Delivered:** 1.0.0  
> **Date:** March 3, 2026  
> **Project Name:** Cosmic Quest  
> **Previous Name:** Obed's Quest (renamed in v1.0.0)  

---

## 1. Source Code Ownership

| Item | Owner |
|---|---|
| **Full source code** | Christ Cosmopolitan International (CCI) Church |
| **Game engine (game.js)** | CCI Church — full ownership |
| **Server code (server.py)** | CCI Church — full ownership |
| **UI/HTML/CSS** | CCI Church — full ownership |
| **Sermon content** | CCI Church — originated from church sermons |
| **License** | Proprietary — all rights reserved by CCI Church |

### Statement
All intellectual property, including source code, sermon content, game logic, and UI design for **Cosmic Quest** is fully owned by **Christ Cosmopolitan International Church**. The developer/contractor who built the project has **no retained ownership** of the code or content. CCI may modify, distribute, sell, or sublicense the software without restriction.

---

## 2. Asset Ownership

| Asset Type | Owner | Notes |
|---|---|---|
| **Sermon text content** | CCI Church | Originated from church sermon series |
| **Sound effects (.mp3)** | Verify licensing | Some may be from public domain / royalty-free |
| **Game graphics** | CCI Church | All generated via canvas code (no external images) |
| **App Store icons** | To be created | Must be created by CCI design team |
| **Screenshots / Marketing** | To be created | For store listings |
| **Church logos/branding** | CCI Church | YouTube & website links included in game |

### Important Notes on SFX
The `.mp3` sound files (listed below) should be verified for licensing:
- `jump-correct.mp3`, `jump-igotthis.mp3`, `jump-applepay.mp3`
- `mission-successful.mp3`, `hit-ahh.mp3`
- `warn-eww.mp3`, `warn-moment.mp3`, `warn-jesus.mp3`, `warn-tellsomething.mp3`
- `over-gey.mp3`, `over-spongebob.mp3`, `over-akrobeto.mp3`, `over-wetin.mp3`, `over-rizzbot.mp3`
- `win-omg.mp3`, `win-problems.mp3`, `win-juju.mp3`, `tie-mumu.mp3`

**Recommendation:** Replace with original recordings or confirmed royalty-free sounds before App Store / Play Store submission.

---

## 3. Repository Location

| Platform | URL / Location |
|---|---|
| **Local Development** | `C:\Users\LENOVO\Desktop\CCI` |
| **Remote Repository** | _Not yet set up_ |

### Recommended Setup
```bash
# Initialize git repo
cd C:\Users\LENOVO\Desktop\CCI
git init
git add .
git commit -m "Cosmic Quest v1.0.0 — initial release"

# Push to GitHub (private repo recommended)
# Create repo at: https://github.com/ChristCosmopolitan/cosmic-quest
git remote add origin https://github.com/ChristCosmopolitan/cosmic-quest.git
git push -u origin main
```

### Suggested Repository Structure
- **Platform:** GitHub (private repository)
- **Organization:** `ChristCosmopolitan` or church's GitHub account
- **Repo name:** `cosmic-quest`
- **Branch strategy:** `main` (production), `dev` (development)

---

## 4. Access Credentials

| Service | Account | Notes |
|---|---|---|
| **GitHub Repository** | _To be created_ | Use church's organizational account |
| **CrazyGames Developer** | _To be created_ | https://developer.crazygames.com |
| **Google Play Console** | _To be created_ | Requires $25 one-time fee |
| **Apple Developer Account** | _To be created_ | Requires $99/year |
| **AdMob Account** | _To be created_ | https://admob.google.com |
| **Web Hosting** | _Current: localhost_ | Deploy to production server |

### Credential Management
- Store credentials in a secure password manager (e.g., 1Password, Bitwarden)
- Ensure at least 2 church leadership members have access to all accounts
- Use a shared `admin@christcosmopolitan.org` email for developer accounts where possible
- Enable 2FA on all accounts

---

## 5. Version Delivered

### v1.0.0 — March 3, 2026

**What's Included:**

| Component | Status |
|---|---|
| Core game engine | ✅ Complete |
| 9 difficulty levels | ✅ Complete |
| 19 sermon series (700+ messages) | ✅ Complete |
| Level-based sermon rotation | ✅ Complete |
| Double jump + slide mechanics | ✅ Complete |
| Score + combo system | ✅ Complete |
| Leaderboard (local server) | ✅ Complete |
| Player score history | ✅ Complete |
| Sound effects system | ✅ Complete |
| Touch + keyboard controls | ✅ Complete |
| Scroll collection & review | ✅ Complete |
| Pause system | ✅ Complete |
| CrazyGames SDK integration | ✅ Complete |
| Capacitor/App Store readiness | ✅ Ready (not yet built) |
| AdMob integration points | ✅ Placeholders ready |
| Platform detection layer | ✅ Complete |
| Haptic feedback (native) | ✅ Complete |
| Safe area support (notch) | ✅ Complete |
| Audio unlock (mobile) | ✅ Complete |
| Technical documentation | ✅ Complete |
| Deployment guide | ✅ Complete |
| Content structure docs | ✅ Complete |
| Ownership document | ✅ This document |

**What's NOT Yet Done (Future Work):**

| Component | Status | Notes |
|---|---|---|
| Capacitor native build | ⬜ Not built | Requires Node.js setup + IDE |
| AdMob actual integration | ⬜ Placeholder | Needs AdMob account + unit IDs |
| App Store submission | ⬜ Not submitted | Needs Apple Developer Account |
| Play Store submission | ⬜ Not submitted | Needs Google Play Console |
| CrazyGames submission | ⬜ Not submitted | Needs CG developer account |
| App icons & splash screens | ⬜ Not created | Design team to create |
| Background music | ⬜ Not added | Placeholder code in docs |
| Remote leaderboard API | ⬜ Local only | Needs production server |
| Privacy policy page | ⬜ Not created | Required for store submissions |

---

## 6. Technology Stack Summary

```
┌─────────────────────────────────────────────────┐
│                 Cosmic Quest v1.0.0             │
├─────────────────────────────────────────────────┤
│  Frontend:  HTML5 Canvas + Vanilla JS + CSS3    │
│  Backend:   Python 3.8+ stdlib HTTP server      │
│  Database:  SQLite (auto-created)               │
│  Native:    Capacitor 5/6 (when initialized)    │
│  Web SDK:   CrazyGames SDK v3                   │
│  Ads:       AdMob (placeholders ready)          │
│  Storage:   localStorage (sermon rotations,     │
│             high scores, player names)          │
│  Audio:     Web Audio API + HTML5 Audio         │
└─────────────────────────────────────────────────┘
```

---

## 7. Handover Checklist

For the receiving team/developer:

- [ ] Read all 4 documentation files in `docs/` folder
- [ ] Run game locally: `python server.py` → `http://localhost:8080`
- [ ] Verify game plays correctly in browser
- [ ] Set up Git repository (see Section 3)
- [ ] Create developer accounts (CrazyGames, Google Play, Apple Developer)
- [ ] Create AdMob account and get ad unit IDs
- [ ] Create app icons and screenshots
- [ ] Build Android APK via Capacitor (see Deployment Guide)
- [ ] Build iOS IPA via Capacitor (see Deployment Guide — requires Mac)
- [ ] Submit to CrazyGames (see Deployment Guide)
- [ ] Write Privacy Policy page
- [ ] Replace SFX with confirmed royalty-free or original sounds
- [ ] Deploy production leaderboard server (optional)

---

## 8. Contact & Support

| Role | Contact |
|---|---|
| **Church (Owner)** | Christ Cosmopolitan International |
| **Church Website** | https://christcosmopolitan.org |
| **Church YouTube** | https://www.youtube.com/@ChristCosmopolitan |
| **Developer** | _[Insert developer name/contact here]_ |

---

*This document should be stored with the source code and updated with each version release.*
