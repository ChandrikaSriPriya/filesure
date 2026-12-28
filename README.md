# Company Story — Tarangini Packaging Private Limited

An institutional-style financial intelligence dashboard built with **HTML5, CSS3, Vanilla JavaScript, Chart.js, and JSON**. It is designed to transform structured company filing data into an executive-ready dossier for business owners, chartered accountants (CAs), and lawyers.

## Project Structure

```text
company-story/
├── index.html          # Semantic layout shell & dashboard section containers
├── css/
│   └── style.css       # Responsive financial SaaS design system
├── js/
│   ├── app.js          # App bootstrap, navigation, and DOM rendering
│   ├── dataProcessor.js# Pure formatting, normalization & data-quality audit
│   └── charts.js       # Reusable Chart.js wrapper & empty-state handling
├── data/
│   └── filings.json    # Single source of truth for company & filing data
└── README.md           # Project guide and local run instructions
```

## Current Baseline Data

Only confirmed facts are stored in `data/filings.json`:

- **Legal Name:** Tarangini Packaging Private Limited
- **Entity Type:** Private Limited
- **Incorporated:** 11 July 2016 (`2016-07-11`)
- **Initial Capital:** ₹1,00,000 (`100000 INR`)

No financial statements, identifiers, or risk flags have been invented. All pending sections display honest empty states until verified records are added to `data/filings.json`.

## How to Run Locally

Because `app.js` uses `fetch('./data/filings.json')` and ES Modules (`type="module"`), serve the directory over a local HTTP server instead of double-clicking `index.html` via `file://`.

### Option 1: Python (built-in)
```powershell
cd C:\Users\User\.gemini\antigravity\scratch\company-story
python -m http.server 8080
```
Open `http://localhost:8080` in your browser.

### Option 2: Node.js (`serve`)
```powershell
cd C:\Users\User\.gemini\antigravity\scratch\company-story
npx serve -l 8080
```
Open `http://localhost:8080` in your browser.

### Option 3: VS Code Live Server
Open the `company-story` folder in VS Code, right-click `index.html`, and select **Open with Live Server**.

## Firebase Authentication Setup

Company Story keeps the **Tarangini Packaging Private Limited** dashboard **100% publicly accessible** (`index.html`), while adding real Firebase Authentication for optional user accounts (`auth.html` and protected `profile.html`).

### Files Added
- `auth.html` — Split-screen Login, Signup, Forgot Password, Email Verification, Google Sign-In, and **Explore Demo** access.
- `profile.html` — Protected account profile (display name editing, avatar, verification status, sign-in metadata, sign out).
- `css/auth.css` — Responsive authentication & profile stylesheet matching the dashboard palette.
- `js/firebase.js` — Firebase Web SDK v11 config, error mapper, and password strength evaluator.
- `js/authService.js` — Real Firebase Auth operations (no fake auth, no passwords in `localStorage`).
- `js/authPage.js` & `js/profilePage.js` — Page controllers with real auth guards and redirects.

### Manual Steps in Firebase Console
1. Open [Firebase Console](https://console.firebase.google.com/) and create a new project (e.g. `company-story-auth`).
2. Go to **Build → Authentication → Get started**.
3. Under **Sign-in method**, enable:
   - **Email/Password** (leave Email link optional).
   - **Google** (select a project support email and save).
4. Under **Authentication → Settings → Authorized domains**, make sure these are listed:
   - `localhost`
   - `127.0.0.1`
   - Your deployed production domain (when hosting live).
5. Go to **Project Settings → General → Your apps**, click the **Web (`</>`)** icon, register the app, and copy the public `firebaseConfig` object.
6. Paste your values into `DEFAULT_CONFIG` inside `js/firebase.js`:
   - `apiKey`
   - `authDomain`
   - `projectId`
   - `storageBucket`
   - `messagingSenderId`
   - `appId`
7. *(Optional for deployments / CI):* Instead of committing keys, inject `window.__COMPANY_STORY_FIREBASE_CONFIG__ = { ... }` in a script loaded before `js/firebase.js`.
8. *(Security):* Never paste or commit a Firebase Admin **service account JSON** file into frontend code.

### Optional Customization
- Under **Authentication → Templates**, customize the **Email address verification** and **Password reset** sender name & email templates.

## Next Steps

1. Populate verified MCA / financial filing records inside `data/filings.json` (`company.identifiers`, `financials.statements`, `timeline`, `insights`, and `filings`).
2. Wire period/view switchers (`Annual` / `YoY Growth`) in Financial Performance.
3. Add automated financial ratio computation and rule-based risk detection inside `js/dataProcessor.js`.
