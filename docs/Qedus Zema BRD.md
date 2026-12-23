# Qedus Zema (ቅዱስ ዜማ): Business Requirements

Dec 22, 2026 · @Nati

## Overview

Qedus Zema is a simple, offline muzmur book with a built-in player for senbet students. They find a muzmur, read it and listen, even without internet.

**Goals**

- Open any muzmur in 3 taps or fewer.
- Read all lyrics offline, and play any downloaded muzmur offline.
- Publish a new muzmur from a Windows PC without touching code.
- Run well on low-cost Android phones and on iPhones.

**Users**

| User | What they do |
| --- | --- |
| Senbet student | Reads, listens, saves favorites and playlists |
| Publisher (owner) | Adds, edits, and deletes lyrics and recordings, then publishes |

**Version 1 includes:** one muzmur list, lyrics with optional translation, audio player, search, long/short filter, favorites, playlists, name-only profile, settings, optional in-app admin, help and tour, automatic updates.

**Not in version 1:** logins, server or database, categories, feast-day suggestions, student submissions, app store release. A native Android APK comes later only if needed.

## Screens and features

The app has a bottom bar with four tabs: Muzmurs, Favorites, Playlists and Settings. Only after admin is unlocked, a new **Add** tab appears in the bottom bar. A mini player sits above the bar while audio is loaded.

| Screen | What it shows and does |
| --- | --- |
| Muzmurs (home) | All muzmurs in Amharic alphabet order; search; All / Short / Long filter; favorite and download status on each row |
| Lyrics | Title, lyrics, translation if any, favorite, add to playlist, text size, player; Edit and Delete buttons only when admin is unlocked |
| Player | Full controls, opened from the mini player |
| Favorites | Saved muzmurs, with play all |
| Playlists | Create, rename, delete, add, remove, reorder, play all |
| Settings | Name, language, theme, text size, downloads, Admin, help and tour, about |
| Add (admin only) | Add a new muzmur; shown in the bottom bar only after admin is unlocked |
| First launch | Ask name (can skip), short tour, how to add to home screen |

**Search**

- Searches titles, lyrics and translations, with results as the user types.
- Treats same-sounding letters as equal: ሀ/ሐ/ኀ, ሰ/ሠ, አ/ዐ, ጸ/ፀ.
- Ignores repeat marks such as /2/.

**Long and short**

- Short means 4 original lines or fewer; long means 5 or more.
- Translation lines do not count. The refrain counts once.
- A `length:` line in a muzmur file overrides the automatic result.

**Player**

| Control | Behavior |
| --- | --- |
| Play / pause | Also available from the lock screen |
| Next / previous | Tap changes muzmur; hold moves 5 seconds forward or back, repeating while held |
| Seek bar | Shows elapsed and total time; also the alternative to the hold gesture |
| Repeat | Off, all, or one |
| Speed | 0.75x, 1x, 1.25x, 1.5x |
| Text size | Changes lyrics size only, and is remembered |

**Profile and settings**

- The profile is a name saved on the phone. No account or password.
- Language: English (default) or Amharic, for all labels.
- Theme: Auto (default), Light or Dark.
- Help explains downloading, offline use, hold-to-seek and adding to home screen. The tour can be replayed.

**Admin (optional, owner only)**

- **Settings > Admin:** Enter a GitHub fine-grained personal access token once, limited to this app's repositories with **Contents: Read and write** permission.
- **Verification and storage:** Check the token with GitHub before unlocking. Store it only on this phone—never in code, logs, or the repository.
- **Setup instructions:** Explain step by step in Settings > Admin how to create the fine-grained token on GitHub:
  1. Open GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token.
  2. Give it a name and expiration date.
  3. Under **Repository access**, choose **Only select repositories** and select this app's repositories.
  4. Under **Permissions → Repository permissions**, set **Contents** to **Read and write**.
  5. Generate the token, copy it, and paste it into Settings > Admin.
- **Unlocked controls:** Only after unlocking, show a new **Add** tab in the bottom bar, and **Edit** and **Delete** buttons inside each muzmur.
- **Remove admin key:** Provide a **Remove admin key** button that deletes the stored token from the phone and immediately hides all admin controls.
- **Students:** Students must see no admin controls (no Add tab and no Edit or Delete buttons).

## Lyrics, audio, publishing and offline

Each muzmur is one text file plus one recording with the same number, for example `001.txt` and `001.wav`.

```
title: የመዝሙሩ ርዕስ

(አዝማች መስመር 1)
(አዝማች መስመር 2)

አዝ፡-
(ቁጥር 1፣ መስመር 1)
(ቁጥር 1፣ መስመር 2)

--- ትርጉም ---
(የአማርኛ ትርጉም)
```

**File rules**

- Files are saved as UTF-8. The first line is `title:`.
- The opening lines are the refrain. Each `አዝ፡-` starts a verse, on its own line or before the first words.
- One half-line per line. Extra spaces are collapsed.
- `--- ትርጉም ---` and the translation are optional. They are used for short and Ge’ez muzmurs. The app shows a translation only when the file has one.
- Repeat marks such as /2/ are shown small, in the accent red.
- A missing recording is allowed: the muzmur shows lyrics only.
- A file number is never reused, so favorites and playlists stay correct.

**Publishing**

The publisher adds files to a folder and double-clicks `publish.bat`. The script:

1. Checks every file and lists problems in plain words.
2. Converts any common audio format (WAV, MP3, M4A, OGG/Opus, AAC, FLAC) to M4A (AAC, mono, 48 kbps).
3. Builds `catalog.json` with all lyrics, lengths and audio addresses.
4. Uploads audio first, then the catalog, to GitHub.

A file with a problem is skipped and reported; the others still publish. Original recordings stay on the PC and are never uploaded.

**Storage**

| Item | Plan |
| --- | --- |
| App and lyrics | One GitHub repository with GitHub Pages |
| Audio | One or two more repositories with Pages; the script starts a new one at 900 MB |
| Size estimate | About 1.8 MB per 5 minutes; 500 muzmurs of 5 minutes is about 900 MB |
| Limits | [1 GB per published site, 100 GB traffic a month (soft)](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) |

The repositories are public, so anyone with the link can read the lyrics and play the recordings.

**Offline and updates**

- The app and all lyrics work offline after the first visit.
- Audio downloads when first played, or by “Download” on one muzmur, a playlist or all. The size is shown first.
- Downloads show progress, can be cancelled, resume by retrying, and can be deleted in Settings.
- When online, the app checks for new muzmurs and updates itself quietly. A changed recording is downloaded again.
- An update never removes favorites, playlists or downloads.

## Design, quality and technology

The look is clean iPhone-style liquid glass: glass only on the top bar, bottom bar, mini player and sheets. Lyrics sit on a solid background.

| Color | Light theme | Dark theme | Use |
| --- | --- | --- | --- |
| Sky blue (fill) | #38BDF8 | #38BDF8 | Buttons, active tab; dark text on top |
| Sky blue (text) | #0369A1 | #7DD3FC | Links, icons |
| Red accent | #B3261E | #FF8A80 | Headings, አዝ, favorite heart, repeat marks |
| Background | #F6FAFD | #0B1220 | Screens |

- Font: Noto Sans Ethiopic, bundled in the app so it works offline.
- Logo: a simple “Q” mark with a music feel. Use the owner’s file if supplied, otherwise Cursor draws an SVG.
- Lower-cost phones, or a “reduce transparency” setting, get solid bars instead of blur.

### Quality checklist (all must pass)

- [ ] **Navigation:** main screen is clear without help; current tab is marked; back works everywhere; main actions are easy to find, in few steps.
- [ ] **Layout:** consistent spacing, type, colors and components; clear primary actions; nothing clips on small or large screens, portrait or landscape.
- [ ] **Touch:** targets at least 48 × 48 px with space between; press feedback; progress for long tasks; no double actions; every gesture has a button or bar alternative.
- [ ] **States:** loading, empty, error, success and offline designed; errors say how to recover; typed input is kept.
- [ ] **Forms:** visible labels, optional fields marked, messages beside the field, right keyboard, examples shown; deleting has undo or confirmation.
- [ ] **Accessibility:** enough contrast; text scales without breaking; screen reader labels; icons have text where unclear; color is never the only signal; reduced motion respected.
- [ ] **Privacy and trust:** no personal data leaves the phone; no tracking; permissions asked only when needed, with a reason; success is never shown for a failed action.
- [ ] **Performance:** opens in under 2 seconds after first visit; smooth list of 500; optimized images; safe areas and keyboard handled; short, purposeful animations.

### Technology

| Part | Choice |
| --- | --- |
| App | Progressive Web App (PWA) with Vite, Preact and TypeScript |
| Offline | Service worker (vite-plugin-pwa) and Cache Storage for audio |
| User data | IndexedDB on the phone; ask the browser for persistent storage |
| Search | In the app, no server |
| Lock screen | Media Session API |
| Publish script | Node.js, FFmpeg and Git on Windows |
| Android APK (later) | Wrap the same app with Capacitor |

The service worker must answer audio range requests from saved files. Without this, offline seeking and playback can fail on iPhone.

## Build plan for Cursor

Build one stage at a time, and test each on a real phone before the next.

| Stage | Build | Done when |
| --- | --- | --- |
| 1 | File format, publish script, 5 sample muzmurs | `publish.bat` creates a correct catalog and audio |
| 2 | List, lyrics, search, filter, themes, languages | All work with sample data |
| 3 | Player | All controls work, including lock screen |
| 4 | Offline, downloads, updates | Works in airplane mode on Android and iPhone |
| 5 | Favorites, playlists, profile, settings, tour | Data stays after closing and updating |
| 6 | Glass polish and quality checklist | Every checklist item passes |
| 7 | Full content | All muzmurs published and proofread |

**Prompt to start Cursor:** save this document as `docs/BRD.md`, then type:

> Read docs/BRD.md. Build stage 1 only. Explain how to test it in simple steps, then wait for me.

**Risks**

| Risk | What to do |
| --- | --- |
| Amharic text from PDFs comes out scrambled | Test one PDF before converting all |
| Audio outgrows GitHub | Move audio to another host; only the catalog addresses change |
| iPhone removes saved data when storage is low | Add to home screen; offer to download again |
| iPhone stops downloads when the app is closed | Keep the app open during “Download all” |

**Needed from the owner**

- [ ] One sample lyrics PDF
- [ ] 5 sample recordings with their lyrics
- [ ] Logo file, if not drawn by Cursor
- [ ] Node.js, Git and FFmpeg installed on the Windows PC (Cursor can guide this)
