<div align="center">

# KomaDrop

**A cozy frosted-night Manhwa, Manga & Anime release scheduler, smart link vault, and chapter/episode drop notifier.**

[![Build Android APK](https://img.shields.io/badge/Android_APK-GitHub_Actions-8B5CF6?style=for-the-badge&logo=android&logoColor=white)](../../actions)
[![Capacitor Ready](https://img.shields.io/badge/Capacitor-Android_Native-06B6D4?style=for-the-badge&logo=capacitor&logoColor=white)](./capacitor.config.ts)
[![React + TypeScript](https://img.shields.io/badge/React_19-TypeScript-38BDF8?style=for-the-badge&logo=react&logoColor=white)](./package.json)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-818CF8?style=for-the-badge&logo=tailwindcss&logoColor=white)](./src/index.css)

</div>

---

## Highlights

- **Frosted Night Glassmorphism:** Midnight obsidian canvas (`#0B0D14`) with soft violet and electric cyan ambient radial glow, translucent frosted glass panels, rounded geometry, and crisp `Nunito` + `Plus Jakarta Sans` typography.
- **Smart Link Vault & One-Tap Launch:** Save custom reader/watch links (MangaDex, Webtoon, MANGA Plus, Crunchyroll, or any custom site) with cover artwork, chapter/episode progress (`+1` / `-1`), and one-tap external browser launch.
- **Timezone-Aware Release Scheduler:** Automatically calculates local drop countdowns (`Drops in 3h 20m`, `Dropped 15m ago`), marks unread releases with a `New Drop!` badge, and fires Web & Capacitor Local Notifications.
- **Interactive Release Calendar:** Weekly strip and full monthly calendar color-coded by media type (**Violet** = Manhwa, **Pink** = Manga, **Cyan** = Anime). Tap any date to inspect scheduled drops and launch links directly.
- **Android Home Screen Widget:** Syncs today's drops to native Android `SharedPreferences` (`KomaDropWidgetPrefs`) with ready-to-use Kotlin/XML widget templates in `/android-widget-template/`.
- **JSON Backup & Restore:** Export and import your entire Link Vault anytime, or test notifications instantly with **Simulate Drop Alert**.

---

## Navigation Overview

| Tab | Purpose |
| :--- | :--- |
| **Drops** | "Dropping Today" spotlight cards, `New Drop!` unread badges, quick media filters (`All`, `Manhwa`, `Manga`, `Anime`), and live countdowns. |
| **Schedule** | Interactive weekly strip + monthly calendar view with color-coded drop dots and day breakdown panel. |
| **Vault** | Searchable grid/list library with cover thumbnails, chapter/episode steppers, release times, and status filters. |
| **Settings & Widget** | Notification permissions, check interval selector, **Simulate Drop Alert**, JSON export/import, and live Android Home Screen Widget preview. |

---

## Download Android APK (One-Click via GitHub)

Every push to `main` automatically compiles the Capacitor Android project and attaches a downloadable `app-debug.apk`:

1. Open the **Releases** tab (or **Actions → Build KomaDrop Android APK**) in this repository.
2. Download `app-debug.apk` from the latest release or workflow artifact.
3. Install the APK on your Android device (enable *Install unknown apps* if prompted).
4. Long-press your Android Home Screen → **Widgets** → add **KomaDrop** to see today's drops at a glance.

---

## Local Development & Capacitor Setup

```bash
# 1. Install dependencies
npm install

# 2. Run the web app locally on http://localhost:3000
npm run dev

# 3. Build production bundle
npm run build
```

### Building the Android App Locally

```bash
# Add Android platform (first time only)
npx cap add android

# Copy native widget files into Android project
mkdir -p android/app/src/main/java/com/komadrop/app
cp android-widget-template/java/com/komadrop/app/KomaDropWidgetProvider.kt android/app/src/main/java/com/komadrop/app/
cp android-widget-template/res/layout/*.xml android/app/src/main/res/layout/
cp android-widget-template/res/xml/*.xml android/app/src/main/res/xml/
cp android-widget-template/res/drawable/*.xml android/app/src/main/res/drawable/

# Sync web build & open in Android Studio
npx cap sync android
npx cap open android
```

> **Optional Signed Release APKs:** Add `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD` to your GitHub Repository Secrets to automatically generate signed `app-release.apk` builds in GitHub Actions.
