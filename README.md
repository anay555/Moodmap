# MoodMap ⚡
### *Your calendar, tuned to your energy*

> A personal productivity web app that tracks your daily energy levels, visualizes mood patterns over time, and uses Gemini AI to align your Google Calendar with the way you actually feel.

---

## 📋 Overview

MoodMap is a single-page web application that bridges the gap between how you *feel* and how your *day is scheduled*. Most productivity tools treat all hours of the day as equal — MoodMap doesn't. It learns your natural energy rhythms, identifies mismatches in your calendar, and gives you AI-powered coaching to help you work with your biology, not against it.

Built entirely with vanilla HTML, CSS, and JavaScript — no frameworks, no bundlers, no dependencies.

---

## 🎯 Chosen Vertical

**Personal Productivity & Wellbeing**

MoodMap targets the growing need for tools that acknowledge the human element in scheduling. Knowledge workers, students, and remote professionals often over-schedule high-focus tasks during their energy troughs — leading to burnout and poor output. MoodMap provides lightweight, daily awareness that builds into actionable weekly insights.

---

## ⚙️ How It Works

1. **Log your energy** — Each day, rate your energy from 1 (😴 Very Low) to 5 (⚡ High) with an optional note about what's affecting you.
2. **Sync your calendar** — After signing in with Google, MoodMap fetches your Google Calendar events for the day.
3. **Get AI insights** — Gemini AI analyzes your mood history alongside your schedule to identify peak hours, low-energy patterns, and potential scheduling conflicts.
4. **Reschedule with one click** — If a high-focus meeting is scheduled during your historically low-energy period, MoodMap suggests a better time and can update your Google Calendar via the API.
5. **Review your patterns** — The Patterns view shows a 7-day energy heatmap and weekly bar charts built from your history. The Weekly Report compares week-over-week performance and downloads as a `.txt` file.

---

## 🛠️ Google Services Used

| Service | Purpose |
|---|---|
| **Google Identity Services (GSI)** | OAuth 2.0 sign-in; securely obtains an access token without requiring a backend server |
| **Google Calendar API v3** | Fetches today's events (`GET /calendars/primary/events`) and reschedules flagged events (`PATCH /calendars/primary/events/{id}`) |
| **Gemini API (gemini-2.5-flash)** | Analyzes mood history and calendar data to generate daily tips, identify scheduling mismatches, and produce weekly coaching paragraphs |

---

## 📸 Screenshots

> *Add screenshots of your running app here.*

| Today View | Patterns View | Weekly Report |
|---|---|---|
| *(screenshot)* | *(screenshot)* | *(screenshot)* |

---

## 🚀 Setup Instructions

### Prerequisites

- A modern browser (Chrome or Edge recommended)
- A Google account
- Access to [Google Cloud Console](https://console.cloud.google.com)
- Access to [Google AI Studio](https://aistudio.google.com)

---

### 1. Clone the Repository

```bash
git clone https://github.com/your-username/moodmap.git
cd moodmap
```

Or simply download and unzip the project folder.

---

### 2. Set Up Google Cloud Console

#### Enable the Calendar API

1. Go to [Google Cloud Console](https://console.cloud.google.com) and create a new project (or select an existing one).
2. Navigate to **APIs & Services → Library**.
3. Search for **Google Calendar API** and click **Enable**.

#### Configure OAuth Consent Screen

1. Go to **APIs & Services → OAuth consent screen**.
2. Choose **External** and fill in the required fields (App name, support email).
3. Under **Scopes**, add:
   - `https://www.googleapis.com/auth/calendar.readonly`
   - `https://www.googleapis.com/auth/calendar.events`
   - `https://www.googleapis.com/auth/userinfo.profile`
4. Add your Google account as a **Test user**.

#### Create OAuth Credentials

1. Go to **APIs & Services → Credentials → Create Credentials → OAuth Client ID**.
2. Choose **Web application**.
3. Under **Authorized JavaScript Origins**, add:
   - `http://localhost` (for local file testing)
   - `http://127.0.0.1`
   - The origin of any server you host from (e.g. `http://localhost:5500` if using VS Code Live Server)
4. Copy the **Client ID** — you'll need it in the next step.

---

### 3. Get a Gemini API Key

1. Visit [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Click **Create API Key** and copy it.

---

### 4. Add Your Keys to the App

The repository includes `app.example.js` as a template. Copy it to create your local `app.js`:

```bash
cp app.example.js app.js
```

Then open `app.js` and replace the placeholder values:

```js
window.CONFIG = {
    // Replace with your keys
    GOOGLE_CLIENT_ID: 'YOUR_GOOGLE_CLIENT_ID_HERE',  // From Google Cloud Console
    GEMINI_API_KEY:   'YOUR_GEMINI_API_KEY_HERE'     // From Google AI Studio
};
```

> ⚠️ `app.js` is listed in `.gitignore` — your real keys will never be accidentally committed. `app.example.js` (with placeholders only) is what's tracked in the repo.

---

### 5. Open in Browser

MoodMap runs entirely in the browser — no server required.

**Option A — Open directly:**
```
Open index.html in Chrome or Edge
```

**Option B — Use VS Code Live Server (recommended):**
1. Install the [Live Server extension](https://marketplace.visualstudio.com/items?itemName=ritwickdey.LiveServer).
2. Right-click `index.html` → **Open with Live Server**.
3. The app will open at `http://127.0.0.1:5500`.

> Note: Google OAuth requires the page to be served from an origin that matches your authorized JavaScript origins — opening as a raw `file://` URL may fail. Live Server is the easiest fix.

---

## 🏗️ Architecture

```
moodmap/
├── index.html          # Single-page app shell; all views, modals, and nav defined here
├── app.js              # 🔑 Global config — API keys live HERE and only here
├── style.css           # All styling: layout, themes, animations, responsive breakpoints
├── script.js           # Core app logic: navigation, mood logging, Google OAuth flow
├── calendar.js         # Google Calendar API integration: fetch, render, PATCH (reschedule)
├── gemini.js           # Gemini API integration: daily insights + weekly coaching
├── patterns.js         # Patterns view: 7-day heatmap + bar chart rendered from localStorage
└── weekly.js           # Weekly Report: stats calculation, Gemini coaching, file export
```

### Data Flow

```
User logs mood
      │
      ▼
localStorage  ──────────────────────────────────────────┐
                                                         │
Google Calendar API → calendar.js                       │
      │                                                  │
      └──→ window.activeCalendarEvents                   │
                     │                                   │
                     ▼                                   ▼
              gemini.js ← analyzeMoodPatterns(moodHistory, events)
                     │
                     ▼
         Insights UI + Reschedule Modal
                     │
                     ▼ (on Confirm)
         PATCH → Google Calendar API
```

### State Management

All mood data is stored in `localStorage` under the key `moodmap_daily_entries` as a date-keyed object:

```json
{
  "2026-4-20": {
    "energy": "4",
    "emoji": "😊",
    "reason": "Good sleep",
    "time": "9:15 AM",
    "fullDate": "2026-04-20T03:45:00.000Z"
  }
}
```

The Google OAuth access token is stored in `sessionStorage` (cleared on tab close) under `moodmap_access_token`.

---

## 💡 Assumptions

- **One mood log per day.** The app is designed around a single daily check-in. The key is overwritten if the user edits their entry.
- **Primary calendar only.** MoodMap fetches events from the user's primary Google Calendar. Shared or secondary calendars are not currently included.
- **Browser-only storage.** No backend or database is used. All data is local to the user's device and browser profile.
- **Time zones.** The app uses the browser's local time zone for all date comparisons and calendar API queries.
- **Gemini key is client-side.** Since this is a frontend-only app, the Gemini API key is included in client-side JS. For a production deployment, this should be proxied through a backend function.
- **Calendar write permissions.** The reschedule feature requires the user to have granted `calendar.events` scope. If only `calendar.readonly` was granted, the PATCH request will fail gracefully with an error message.

---

## 🔮 Future Scope

- **Multi-day mood tracking per day** — Allow logging energy at different times (morning, afternoon, evening) to improve heatmap resolution.
- **Backend proxy for API keys** — Move Gemini and Calendar calls through a lightweight serverless function (e.g. Cloud Run or Firebase Functions) to eliminate client-side key exposure.
- **Push notifications** — Daily reminder to log mood via browser Notification API.
- **Data export** — Full CSV export of mood history for users who want to analyze data in external tools.
- **Team mode** — Aggregate anonymized energy patterns across a small team to help managers schedule collaborative work during shared peak hours.
- **Calendar integration for all calendars** — Support fetching events from multiple calendars, not just primary.
- **Mood journaling** — Expand the optional note into a richer journaling experience with tagging and full-text search.
- **Recurring pattern alerts** — Automatically notify the user when a consistent low-energy pattern is detected (e.g. "You're consistently low on Monday mornings").

---

## 📄 License

MIT — free to use, modify, and distribute.

---

*Built for the PromptWars hackathon. Powered by Google Calendar API, Gemini AI, and pure vanilla JavaScript.*
