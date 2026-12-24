# SyncBoard

**A lightweight, real-time collaborative project board with three draggable columns, quick filters, glowing Neon Pulse aesthetics, an interactive guided tour, and shareable teammate links.**

![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Firestore_%26_Auth-FFCA28?style=flat-square&logo=firebase&logoColor=black)
![Framer Motion](https://img.shields.io/badge/Framer_Motion-15-0055FF?style=flat-square&logo=framer&logoColor=white)

---

## Overview

SyncBoard helps small product, engineering, design, and operations teams track work together without heavyweight project-management overhead. Open it straight into a local interactive **preview board** with instant cross-tab real-time sync—or sign in with Google to collaborate live across devices via **Firebase Firestore**.

---

## Key Features

### Board & List Views
- **Three draggable columns** (`To Do`, `In Progress`, `Done`) with smooth spring-animated reorder, enter, and exit transitions powered by **Framer Motion** (`LayoutGroup` + `AnimatePresence`).
- **Quick-move arrows & inline composers** on every column for fast keyboard- and mouse-friendly triage.
- **Collapsible Done archive** to tuck away finished cards without deleting history, with one-click restore.
- **Compact progress summary bar** displaying completion percentage, done/active counts, optional `In Progress` WIP limit warnings, blocked count shortcut, and archived count.
- **List View tab** alongside the Board view for compact scanning, inline status changes, checklist totals, due dates, and archiving.

### Task Collaboration & Details
- **Subtask checklists** inside every task with completion counts surfaced directly on cards and list rows.
- **Live comment threads** synced in real time with teammates.
- **Blocked status flag** with a short blocker reason highlighted clearly on cards and in list view.
- **Hover micro-toolbars** that reveal **Copy**, **Duplicate**, **Paste**, and **Quick Add** buttons when your cursor approaches a card or column.
- **Live Activity feed** & **Members directory** tracking board updates and per-member task counts.

### Filtering, Sorting & Shareable URLs
- **Symmetric aligned toolbar** with uniform search box, segmented quick filters (`All`, `Assigned to me`, `High priority`, `Due soon`, `Blocked`), area and assignee dropdowns, sort control, and right-aligned task count.
- **Sort controls** (`Manual order`, `Priority`, `Due date`, `Recently updated`).
- **Unique shareable URLs** that preserve your active filters and sort mode, with **cross-tab real-time sync** (`BroadcastChannel` + `localStorage` room IDs) plus a **Simulate teammate update** action in preview mode and full **Firebase Firestore** sync when signed in.

### Interactive Guided Tour
- Automatic step-by-step spotlight walkthrough for brand-new users introducing dragging/dropping, the symmetric filter bar, progress & WIP tracking, exports/themes, real-time share links, and keyboard shortcuts—replayable anytime via the **Guide** button in the top bar.

### Four Switchable Visual Themes (Default: Neon Pulse)
Open **Settings** (or press `,`) to switch instantly between four saved themes:

| Theme | Style |
| --- | --- |
| **Neon Pulse** *(default)* | Obsidian grid canvas with glowing electric cyan, magenta-violet, and neon emerald borders, cards, buttons, and halo effects |
| **Classic Clean** | Calm neutral light canvas with subtle 3D elevation |
| **Vibrant Studio** | Bright layered surfaces with bold purple, blue, and emerald column accents |
| **Midnight Spatial** | Deep frosted glass dark columns with luminous edges |

### Backups & Exports
- **JSON Backup** (`schemaVersion: 1`) including board metadata, summary counts, active & archived tasks, subtasks, and timestamps.
- **CSV Spreadsheet Export** with UTF-8 BOM (for clean Excel/Sheets Unicode support) and automatic formula-injection neutralization.

### Board Settings & Access Control
- Rename the board, edit its description, configure an `In Progress` **WIP limit**, export backups, switch appearance themes, or delete the board (owner only).
- Toggle **Link access** between *Anyone with link can update* (signed-in teammates) and *Existing members only*.

---

## Keyboard Shortcuts

Press `?` anywhere in the app (or click the keyboard icon in the top bar) to open the visual legend:

| Key | Action |
| --- | --- |
| `N` | New task in focused column |
| `/` | Focus search & filter bar |
| `V` | Paste copied task into focused column |
| `S` | Open share & link modal |
| `,` | Open board settings & themes |
| `1` / `2` / `3` | Focus `To Do`, `In Progress`, or `Done` column |
| `B` | Switch to Board view |
| `L` | Switch to List view |
| `A` | Switch to Activity view |
| `M` | Switch to Members view |
| `?` | Toggle keyboard shortcuts legend |
| `Esc` | Close open modal, drawer, or composer |

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **UI** | React 19, TypeScript, Lucide React |
| **Build Tool** | Vite 8 |
| **Styling** | Tailwind CSS v4 + CSS custom property themes |
| **Animations** | Framer Motion 15 |
| **Realtime Backend** | Firebase Authentication (Google Sign-In) & Cloud Firestore |
| **Testing** | Node.js built-in test runner (`node:test`) via `tsx` |

---

## Getting Started

### Prerequisites
- **Node.js** 20+ (22+ recommended)
- **npm**
- *(Optional)* A **Firebase** project with Firestore & Google Authentication enabled for live multi-user sync.

### Installation

```bash
git clone https://github.com/<your-username>/syncboard.git
cd syncboard
npm install
```

### Environment Variables

Copy `.env.example` to `.env` if you run with custom integrations or hosting configuration:

```bash
cp .env.example .env
```

See `.env.example` for the supported variables (`GEMINI_API_KEY`, `APP_URL`). Do not commit real secrets or private keys.

### Local Development

```bash
npm run dev
```

The app starts on **`http://localhost:3000`**.

- **Preview Mode**: Works immediately with local sample data — no login required.
- **Cloud Sync Mode**: Configure your Firebase web app config in `firebase-applet-config.json` and deploy `firestore.rules` to enable Google Sign-In, shareable live links, and real-time collaboration.

### Production Build & Type Check

```bash
npm run lint     # TypeScript check (tsc --noEmit)
npm run build    # Production bundle via Vite
npm run preview  # Preview the production build locally
```

---

## Running Unit Tests

Core board logic, exports, and theme/clipboard helpers are decoupled from the UI and covered by fast unit tests:

```bash
npx --yes tsx --test src/utils/boardLogic.test.ts src/utils/boardExport.test.ts src/utils/theme.test.ts src/utils/previewSync.test.ts src/utils/tour.test.ts src/utils/authErrors.test.ts
```

---

## Project Structure

```text
├── index.html                  # HTML entry point & default Neon Pulse theme
├── firebase-blueprint.json     # Firestore data schema blueprint
├── firestore.rules             # Firestore security & access-control rules
├── src/
│   ├── App.tsx                 # Main workspace, drag-and-drop & live sync orchestration
│   ├── index.css               # Tailwind v4 setup + 4 switchable themes & neon glow system
│   ├── components/
│   │   ├── ActionToast.tsx     # Floating confirmation toast
│   │   ├── ActivityView.tsx    # Live activity feed
│   │   ├── Avatar.tsx          # Member avatars with neon dark-mode tones
│   │   ├── BoardColumn.tsx     # Draggable column, archive accordion & inline composer
│   │   ├── BoardProgressBar.tsx# Compact right-aligned progress summary bar
│   │   ├── BoardSettingsDrawer.tsx # Theme switcher, WIP limit, export & board settings
│   │   ├── BoardSwitcherModal.tsx  # Switch or create boards
│   │   ├── ErrorBoundary.tsx   # React error boundary fallback
│   │   ├── ExportMenu.tsx      # JSON / CSV export dropdown
│   │   ├── FilterBar.tsx       # Search, quick filters, category, assignee & sort
│   │   ├── KeyboardShortcutsModal.tsx # Interactive shortcuts legend
│   │   ├── ListView.tsx        # Tabular list view with inline status switching
│   │   ├── MembersView.tsx     # Board members table & workload counts
│   │   ├── ShareModal.tsx      # Shareable URL & link access toggle
│   │   ├── TaskCard.tsx        # Draggable glowing task card & hover micro-toolbar
│   │   ├── TaskDetailDrawer.tsx# Task editor, subtasks, blockers & live comments
│   │   └── TopBar.tsx          # Sticky 3-zone header navigation
│   ├── lib/
│   │   ├── firebase.ts         # Firebase SDK initialization
│   │   └── boardService.ts     # Firestore CRUD, subscriptions & sharing helpers
│   ├── types/
│   │   └── board.ts            # Shared TypeScript interfaces & validation constants
│   └── utils/
│       ├── boardExport.ts      # JSON & CSV generators (with formula sanitization)
│       ├── boardLogic.ts       # Filtering, sorting, WIP, progress & validation helpers
│       ├── demoData.ts         # Local preview board seed data
│       └── theme.ts            # Theme definitions, persistence & clipboard formatting
└── vite.config.ts              # Vite + Tailwind v4 configuration
```

---

## Windows Desktop App (`.exe`)

Build and installer steps are in [`packaging/BUILD_EXE_AND_APK.md`](packaging/BUILD_EXE_AND_APK.md).

**Google sign-in in the installed app:** the desktop build serves the app from `http://localhost:47291` and opens Google sign-in in its own window. Firebase must list `localhost` under **Authentication → Settings → Authorized domains**, and the Google provider must be enabled. See the troubleshooting section in the build guide if sign-in still fails.

---

## Security Notes

- Access control for boards, tasks, comments, members, and activity logs is enforced via `firestore.rules`.
- CSV exports prepend a UTF-8 BOM and neutralize leading formula characters (`=`, `+`, `-`, `@`, `\t`, `\r`) to prevent spreadsheet formula injection.
- Never commit private credentials, service-account keys, or `.env` files.

---

## License

MIT — feel free to fork, customize, and share.
