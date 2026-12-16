# Pillars — Offline-First Personal Goal Tracker

A single-user, offline-first Progressive Web App (PWA) and Android APK for tracking daily and yearly goals across three pillars:

- **Physical**: Pushups (yearly goal, quick `+10` / `+20` / `+50`) and Miles Ran (yearly goal, quick `+3.1` / `+5.0` + decimals).
- **Mental**: Books Read and Papers Read (yearly goals with optional titles/notes for a searchable reading log).
- **Spiritual**: Scripture / Conference Talk Study (daily minute target, rolling 7-day & 30-day averages, quick `+15` / `+30` / `+45`) and Reflection & Meditation (daily checkbox with current streak, longest streak, and 30-day completion rate).

All data lives locally in `IndexedDB` so logging works instantly offline. Cross-device syncing between an iPhone and an Android/Samsung tablet is **100% manual** via a separate private GitHub repository (`data.json`).

---

## 1. Download & Install

### iPhone (Safari PWA)
1. Open the hosted app in **Safari**: `https://<your-username>.github.io/<your-repo>/`
   *(For this repo: `https://cparry-phd.github.io/FT-resolution/`)*
2. Tap the **Share** button (square with upward arrow).
3. Scroll down and tap **Add to Home Screen**, then **Add**.
4. Open **Pillars** from your Home Screen for full-screen standalone mode and offline support.

### Android / Samsung Tablet (Standalone `.apk` or PWA)
**Option A — Standalone APK (Recommended for Samsung Tablets):**
1. Open the repo's **Releases** page on your tablet: `.../releases/tag/android-latest`
2. Tap **`Pillars.apk`** to download it, then open it from **My Files → Downloads**.
3. If prompted, allow **Install unknown apps** for My Files (or temporarily toggle off Samsung **Auto Blocker** during installation) and tap **Install**.
4. **Optional Homescreen Widget**: Long-press your home screen → **Widgets** → **Pillars** to add a resizable progress-bar widget showing Physical, Mental, and Spiritual progress at a glance.
5. See [android-apk/README.md](android-apk/README.md) for optional persistent keystore signing details.

**Option B — Browser PWA:**
1. Open the GitHub Pages URL in **Chrome** (`⋮` → **Install app**) or **Samsung Internet** (`≡` → **Add page to → Home screen**).

---

## 2. Set Up Manual Cross-Device Sync

Both the iPhone PWA and the Android APK sync through a **separate private GitHub repository** so your personal goal logs stay private and your app's code history stays clean.

### A. Create a Private Data Repository
1. On GitHub, create a new **Private** repository (for example, `pillars-data`).
2. Check **"Add a README file"** so the `main` branch is initialized.

### B. Create a Fine-Grained Personal Access Token (PAT)
1. Go to **GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Under **Repository access**, select **Only select repositories** and choose your private `pillars-data` repo.
3. Under **Repository permissions**, set **Contents** to **Read and write** *(leave all other permissions off)*.
4. Generate and copy the token (`github_pat_...`).
   *(Tip: You can reuse one token across your devices, or create one token per device so you can revoke a single device independently.)*

### C. Configure Each Device
1. Open **Pillars → Settings → Manual GitHub Cross-Device Sync**.
2. Enter:
   - **Owner / Username**: your GitHub username
   - **Private Data Repo**: `pillars-data`
   - **Branch**: `main`
   - **File Path**: `data.json`
   - **Fine-Grained Personal Access Token**: paste your `github_pat_...` *(stored only in local device storage, never committed or included in backups)*
3. Tap **Save Config**.

### D. How Syncing Works
- **No automatic sync**: Network calls only happen when you explicitly tap **Pull** or **Push**.
- **First device**: Tap **Push** to create `data.json` in your private repo.
- **Second device**: Tap **Pull** to download and merge existing entries and goals.
- **Safe conflict merging**:
  - **Pull** fetches remote `data.json` and merges by entry `id` (keeping the newest `updatedAt` timestamp and honoring `deleted: true` tombstones) without writing to GitHub.
  - **Push** always fetches and merges remote changes *first* before writing, and automatically re-fetches, re-merges, and retries once if GitHub returns HTTP `409`.
- **Local Backups**: Use **Export JSON**, **Export CSV**, and **Import JSON** in **Settings** anytime.

---

## 3. Self-Hosting & Local Development

### Deploy Your Own Copy via GitHub Actions
1. Fork or push this repository to GitHub (`main` branch).
2. Go to **Repository Settings → Pages** and set **Source** to **GitHub Actions**.
3. The included workflows automatically build and publish:
   - **GitHub Pages PWA** ([.github/workflows/deploy.yml](.github/workflows/deploy.yml))
   - **Android APK (`Pillars.apk`)** under the `android-latest` Release ([.github/workflows/build-android.yml](.github/workflows/build-android.yml))

### Run Locally
```bash
npm install
npm run dev      # Start local Vite dev server
npm test         # Run Vitest unit tests
npm run build    # Type-check and build static PWA into dist/
```
