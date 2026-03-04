# Cosmic Quest — Content Structure Document

> **Purpose:** A future developer should understand the sermon/content system in 5 minutes.  
> **Date:** March 3, 2026  
> **Version:** 1.0.0  

---

## 1. Overview

Cosmic Quest is a **sermon-scroll runner**. The collectible items in the game are **scroll messages** containing sermon content from Christ Cosmopolitan International church. The game has:

- **19 sermons** currently loaded
- **~26–40 messages** per sermon
- **Automatic rotation** — every time a player plays, they get the next sermon
- **Level-independent tracking** — each difficulty level cycles independently

---

## 2. How Sermons Are Stored

All sermons are stored in a single JavaScript array inside `game.js` called `SERMON_BANK`:

```javascript
const SERMON_BANK = [
  {
    title: "The Name on the Cross",
    messages: [
      { section: "The Name & Identity",   text: "What was written on the cross...", verse: "John 19:19–20" },
      { section: "The Name & Identity",   text: "Yeshua Ha‑Nazari...",              verse: "John 19:19; Exodus 3:15" },
      { section: "Revelation Moments",    text: "The priests didn't see a charge...", verse: "John 19:21" },
      { section: "Cornerstone → Dominion", text: "Out of Judah came the Corner...",   verse: "Zechariah 10:4" },
      // ... more messages
    ]
  },
  {
    title: "Identity, Truth & Discernment",
    messages: [ /* ... */ ]
  },
  // ... 17 more sermons
];
```

### Location in Code
- **File:** `game.js`
- **Search for:** `const SERMON_BANK = [`
- **Starts at approximately line 60** (after constants and sound definitions)
- **Ends at approximately line 2738**

---

## 3. Message Format

Each message has exactly three fields:

```javascript
{
  section: "The Name & Identity",                    // Category/section label (displayed as header)
  text:    "What was written on the cross wasn't a crime...", // The actual sermon message
  verse:   "John 19:19–20"                            // Bible verse reference (can be empty "")
}
```

| Field | Type | Required | Notes |
|---|---|---|---|
| `section` | string | Yes | Groups related messages; shown as category header |
| `text` | string | Yes | The sermon nugget shown on scroll collection |
| `verse` | string | Yes (can be `""`) | Bible reference; hidden in UI if empty |

### Rules
- Messages can reference any Bible verse or none at all
- Each sermon groups messages by 2–3 sections
- Sections appear in the order they're listed
- The scroll count per run = total messages in that sermon

---

## 4. List of Current Sermons

| Index | Title | Messages | Sections |
|---|---|---|---|
| 0 | The Name on the Cross | 26 | The Name & Identity, Revelation Moments, Cornerstone → Dominion |
| 1 | Identity, Truth & Discernment | 26 | Identity & Mindset, Truth & Labels, Doctrine & Discernment |
| 2 | Christ, Rank & Spiritual Evidence | 28 | Identity/Wisdom/Positioning, Rank/Order/Representation, Spiritual vs Natural |
| 3 | Foundation, Secrets & Edification | 40 | Identity/Foundation/Mindset, Heresy/Secrets/Understanding, Church/Edification/Growth |
| 4 | Silence, Amen & Divine Perception | 40 | Silence/Existence/Origin, Amen/Creation/Process, Knowing God/Meditation |
| 5 | Encounter, Glory & the Sound of Silence | 40 | Encounter/Silence/Presence, The Rock/Glory/Elevation, Silence/Stillness/Depth |
| 6 | Hope, Religion & Salvation | 40 | Hope/Christ/Exchange, Religion/Comparison/Value, Salvation/Process/Mechanics |
| 7 | Church History & Denominational Roots | 40 | Salvation/Deification/Identity, Icons/Traditions/Differences, Reformation/Radical Movements |
| 8 | Movements, Pentecostalism & Ghana's Prophetic Wave | 40 | Historical Roots, Pentecostal Explosion, Ghana's Prophetic Emergence |
| 9 | Justice, Payment & the Testimony of Jesus | 40 | Justice/Fairness/Operation, Sin/Payment/Substitution, Hell/Preaching/Testimony |
| 10 | Ages, Eternal Fire & Christ's Final Victory | 40 | Ages/Purpose/Structure, Eternal Fire/Scriptural Logic, Judgment/Christ's Victory |
| 11 | Judgment, Works & the Lake of Fire | 40 | Judgment/Separation/Works, Ministry/Reward/Loss, Escape/Endurance/Eternal Perspective |
| 12 | Jesus' Identity, Firstborn & Hebrew Kinship | 40 | Identity of Jesus, Firstborn/Vows/Hebraic Context, Cultural Logic/Misinterpretations |
| 13 | Virginity, Vows & Mary's Perpetual Dedication | 40 | Hebrew Family Logic, Fathers/Vows/Marital Structure, Mary/Jesus/Family Dynamics |
| 14 | God's Nature, Godhead & the Power of Amen | 40 | Nature of God, Godhead/Immutability/Essence, Meaning of Amen/Faith/Witnessing Creation |
| 15 | Words, Money, Power & Why People Convert | 40 | How Groups Are Won, Why Money Shapes Religion, Power Encounters/Conversion |
| 16 | Controversy, Secrets & Boldness in Truth | 40 | Controversy/False Prophets, Occult/True Spiritual Knowledge, Heresy/Identity/Boldness |
| 17 | Christmas, Biblical Dates & the Feast Calendar | 40 | Truth vs Tradition/Dates, Timeline Logic/Courses/Conception, Theology of Lights/Temple |
| 18 | Distortion, Santa's Origins & Christmas Lies Exposed | 40 | Ignorance/Distortion, Santa Claus/Nicolaitans/Pagan Structures, Christmas Errors/Lies |

*(Sermons 19+ exist in the code for Nations, and additional topics)*

---

## 5. How to Add a New Sermon

### Step-by-Step

1. **Open** `game.js`

2. **Find** `const SERMON_BANK = [` (around line 60)

3. **Scroll to the end** of the array (before the closing `];`)

4. **Add a new sermon object:**

```javascript
    /* ── Sermon XX: Your Title Here ── */
    {
      title: "Your Sermon Title",
      messages: [
        { section:"Section A", text:"First message of the sermon.", verse:"Genesis 1:1" },
        { section:"Section A", text:"Second message about the topic.", verse:"John 3:16" },
        { section:"Section A", text:"Another insight.", verse:"" },
        { section:"Section B", text:"Moving to next category.", verse:"Romans 8:28" },
        { section:"Section B", text:"Deep spiritual truth here.", verse:"" },
        // Add as many messages as needed (26-40 recommended)
      ]
    },
```

5. **Save the file** — that's it. The rotation system automatically includes the new sermon.

### Guidelines
- **Recommended:** 26–40 messages per sermon
- **Minimum:** 10 messages (fewer makes the run very short)
- **Maximum:** No hard limit, but 50+ means very long runs
- **Sections:** Use 2–3 sections per sermon for variety
- **Verses:** Include when available; use empty string `""` when no verse applies
- **Escaping:** Use `\u2019` for apostrophe, `\u2014` for em-dash, or standard Unicode characters

### Validation
- The game will show the sermon title in logs: `[Sermon] Level X: last=Y → now=Z "Title"`
- Scroll count updates in the HUD: `📜 0/26`
- Test by playing through once to verify all messages display correctly

---

## 6. How Level Rotation Works

```
Rotation Logic (simplified):

Player starts Level 1:
  → Check localStorage: "What sermon did Level 1 play last?"
  → If Level 1 last played sermon index 3
  → Next sermon = (3 + 1) % 19 = sermon 4
  → Save: Level 1 → sermon 4

Player starts Level 3:
  → Check localStorage: "What sermon did Level 3 play last?"
  → If Level 3 never played → start at sermon 0
  → Save: Level 3 → sermon 0

Player starts Level 1 again:
  → Last was sermon 4
  → Next = sermon 5
```

### Key Points
- **Each level tracks independently** — playing Level 1 doesn't affect Level 2's cycle
- **Sermons cycle endlessly** — after the last sermon, it wraps to sermon 0
- **localStorage key:** `cosmicquest_sermon_hist`
- **Format:** `{ "lv1": 5, "lv2": 0, "lv3": 12 }`
- **Clearing localStorage resets all cycles** — player sees sermon 0 again

### Visual Diagram

```
SERMON_BANK:  [S0] [S1] [S2] [S3] [S4] ... [S18]
                                                ↘
Level 1 cycle:  S0 → S1 → S2 → S3 → ... → S18 → S0 → S1 → ...
Level 2 cycle:       S0 → S1 → S2 → ...  (independent)
Level 3 cycle:            S0 → S1 → ...  (independent)
```

---

## 7. Future: Sermon File Structure (Optional Migration)

Currently all sermons are embedded in `game.js`. For a future version with many sermons, you could externalize them:

```
CCI/
├── sermons/
│   ├── index.json          # Master list of all sermons
│   ├── sermon-00.json      # "The Name on the Cross"
│   ├── sermon-01.json      # "Identity, Truth & Discernment"
│   ├── sermon-02.json      # ...
│   └── sermon-18.json
```

### Example `sermons/index.json`:
```json
{
  "sermons": [
    { "id": 0, "file": "sermon-00.json", "title": "The Name on the Cross" },
    { "id": 1, "file": "sermon-01.json", "title": "Identity, Truth & Discernment" }
  ]
}
```

### Example `sermons/sermon-00.json`:
```json
{
  "title": "The Name on the Cross",
  "messages": [
    { "section": "The Name & Identity", "text": "What was written on the cross...", "verse": "John 19:19–20" }
  ]
}
```

### Migration Steps (when ready):
1. Extract each sermon from `SERMON_BANK` into individual JSON files
2. At startup, fetch `sermons/index.json` → load the required sermon JSON on demand
3. This reduces initial JS payload from ~3500 lines to ~800 lines
4. Sermons load dynamically as needed

---

## 8. Content Display in Game

### During Gameplay
- Scrolls appear as floating 📜 emoji items
- One scroll item on screen at a time
- Player collects by running into it
- Collection triggers: +25 score, particle effect, HUD counter update

### Scroll Reading (Paused)
When a scroll is collected, the game can optionally pause and show:
- **Section name** (small, uppercase, gold)
- **Message text** (large, italic, center)
- **Verse reference** (medium, below text)
- **Progress** ("3 of 26 scrolls")
- **Continue button** to resume play

### Post-Game Review
After game-over, all collected scrolls are displayed in a **card-based review**:
- Navigate with ← Back / Next → buttons
- Each card shows section, text, verse
- Counter shows "1 of 12"
- "Done" button proceeds to game-over stats

### Victory
If all scrolls in a sermon are collected:
- Special victory title: "🎉 YOU DID IT! 🎉"
- "All X scrolls of 'Sermon Title' collected — glory to God!"
- Win sound plays

---

## 9. Quick Content Editing Cheat Sheet

| Task | Where to Edit | What to Change |
|---|---|---|
| Add new sermon | `game.js` → `SERMON_BANK` array | Append new sermon object |
| Edit sermon text | `game.js` → find sermon by title | Change `text` field |
| Fix verse reference | `game.js` → find message by text | Change `verse` field |
| Change section name | `game.js` → find messages by section | Change `section` field |
| Reorder sermons | `game.js` → `SERMON_BANK` array | Move sermon objects up/down |
| Remove a sermon | `game.js` → `SERMON_BANK` array | Delete the entire object + comma |
| Reset player cycles | Browser → DevTools → Application → localStorage | Delete `cosmicquest_sermon_hist` |
