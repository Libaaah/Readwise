# ReadWise project summary

ReadWise is a React and TypeScript reading-practice prototype. Its most complete student journey is choosing a starting point and either learning the alphabet or previewing a reading sample. The app does not yet take a student from a recorded initial assessment to a saved result and a personalized dashboard.

This review covers the working tree, including the new assessment and alphabet files. Generated files are grouped by purpose. Installed dependencies and Git internals are excluded. The 30% figure displayed in the prototype is a project estimate. There is no full requirements checklist against which to calculate a verified percentage.

## What students can do

1. Open `/login` or `/signup`. The email forms use the existing Firebase provider when configured. Development mode without a Firebase API key uses a role-based demo. It does not authenticate credentials or persist a real account.
2. Open `/student/dashboard`. The app waits for the profile. Students with `initialAssessmentCompleted === true` see the dashboard. Otherwise, a saved `startWithAlphabet` preference opens the alphabet lesson. Everyone else on the student path goes to the initial selection screen.
3. Choose one card at `/student/initial-assessment`. The action button stays disabled until a choice is made. Students can change their choice. The selection controls the learning material and does not set an assigned reading level.

| Choice | Destination | Available material |
|---|---|---|
| Beginner | `/student/alphabet` | A–Z, uppercase and lowercase pairs, pictures, example words, browser speech playback, Back, Next and Again |
| Basic | `/student/initial-assessment/next` | A, B, D, M, S, T and eight words from Cat to Tree |
| Intermediate | Same preview route | Five short English sentences |
| Advanced | Same preview route | English paragraph about Anu's school day |

The three previews display the selected option, read-aloud instructions, setup progress and Back. Start Assessment is disabled. The progress bar describes the two setup screens. It does not measure reading proficiency. A direct visit to the preview without a valid selection returns to the choices.

For an incomplete Firebase student, choosing Beginner saves a preference in `accountProfiles/{uid}`. Continuing with another choice clears that preference. Selecting a card, previewing text or reaching Z does not complete an assessment. No active screen currently writes a successful initial assessment result.

## Other screens and their limits

| Screen | Current behavior |
|---|---|
| Student dashboard | Lesson cards, daily streak, weekly goal and progress widgets. Much of the content, including the greeting, is fixed demo data. |
| `/student/lessons` | Five lessons with search, status tabs and category filtering. The level dropdown is visible but does not filter the results. |
| `/student/reading/:lessonId` | Passage display, word highlighting and simulated recording controls. The timer and recording state are simulated. |
| `/student/assessment/:assessmentId` | Example metrics, comparison and feedback. The page reads the first sample assessment regardless of the URL ID. |
| `/teacher/dashboard` and `/teacher/students/:studentId` | Class charts, recent activity, student table, individual performance and history using sample data. |
| `/parent/dashboard` | Sample child progress and trends. No live child profile is displayed here. |
| Progress, assignments and administration | Components exist in App.tsx without active routes. The admin role helper points to a dashboard path that has no registered page. |

The student access wrapper covers the dashboard, alphabet and initial assessment routes. Other lesson, reading, result, teacher and parent URLs are outside that wrapper. The dashboard redirect alone does not enforce access across the application. The login screen's Google, Microsoft and password-reset controls lack active click handlers.

## Source files

| File | Purpose and integration |
|---|---|
| `index.html` | Browser entry point and React root. |
| `src/main.tsx` | Mounts React, BrowserRouter, AuthProvider and global CSS. |
| `src/App.tsx` | Routes, role navigation, forms, student redirects, dashboards, demo lessons, sample results and chart components. |
| `src/auth.tsx` | Firebase session restoration, email sign-in and signup, account profile reads and merges, student directory, beginner preference and role destinations. Also defines Google sign-in, reset and sign-out helpers. |
| `src/firebase.ts` | Initializes the Firebase app once, checks environment settings and supplies Auth, Firestore and Google provider access. |
| `src/components/InitialAssessment.tsx` | Four radio cards, selection state, navigation, sample display and setup progress. |
| `src/components/AlphabetLesson.tsx` | Beginner learning activity using browser speech synthesis. Playback depends on the device and available voices. |
| `src/data/initialAssessment.ts` | English samples and assessment types. Malayalam and Hindi have placeholders with an English fallback. |
| `src/components/ui.tsx` | Shared layout, sidebar, buttons, forms, lesson cards, badges, progress indicators, tables, tabs, dialogs, toasts and loading states. |
| `src/data/mockData.ts` | Sample students, lessons, assessments, assignments, monthly activity, class performance and chart data. |
| `src/components/ReadingActivity.tsx` | Separate exercise screens with microphone recording, browser speech recognition and progress summaries. The current router does not mount them. |
| `src/data/readingProgress.ts` | Two separate practice passages, transcript comparison, cached state and Firestore reading activity records. Used by the separate exercise screens. |
| `src/data/readingAnalysis.ts` | Rule-based transcript comparison, word differences, accuracy, correct words per minute, fluency, recommendations and level thresholds. Pronunciation currently copies accuracy. This is not a validated pronunciation model. |
| `src/data/userProgress.ts` | Lesson progress, assessment attempts, history, statistics, caching and Firestore helpers. Type errors remain and the active dashboards use mock data. |
| `src/data/speech.ts` | Sends audio to the transcription API and returns text and language when available. The initial assessment does not call it. |
| `src/types.ts` | Shared role, navigation, lesson, student, assessment and assignment definitions. Some reading-analysis types and fields are missing. |
| `src/utils.ts` | Class-name composition, initials and numeric bounds helpers. |
| `src/styles.css` | Tailwind layers, Inter font, global colors, keyboard focus and scrollbar styling. |
| `src/vite-env.d.ts` | Vite client type declarations. |
| `public/logo.png` | Static logo asset. |

## Backend and storage

| File | Purpose and integration |
|---|---|
| `backend/main.py` | FastAPI service with GET /health and POST /api/transcribe. Uses a lazily loaded faster-whisper CPU model, processes a temporary audio file and returns text and detected language. POST /api/progress only acknowledges a payload and does not persist it. |
| `backend/requirements.txt` | FastAPI, Uvicorn, faster-whisper and multipart upload dependencies. |
| `firestore.rules` | Rules for account profiles, student directory and user records, including teacher and linked-parent access to lesson progress and assessment attempts. Deployment was not verified. |
| `FIRESTORE_SETUP.md` | Firestore setup, directory and profile-linking instructions. |
| `.env.example` | Six Firebase settings and the speech API base URL. No local Firebase environment file was present during review. |

## Build, tooling and supporting files

| Files | Purpose |
|---|---|
| `package.json`, `package-lock.json` | Frontend dependencies, resolved versions and dev, build and preview commands. No test script is defined. |
| `vite.config.ts`, `vite.config.js`, `vite.config.d.ts` | Vite React configuration, compiled copy and declaration. |
| `tsconfig.json`, `tsconfig.node.json` | Strict application TypeScript settings and Vite configuration project. |
| `tsconfig.tsbuildinfo`, `tsconfig.node.tsbuildinfo` | Generated TypeScript build metadata. |
| `tailwind.config.js`, `postcss.config.js` | Design colors, typography, shadows, Tailwind processing and Autoprefixer. |
| `.vscode/launch.json` | Chrome launch configuration points to port 8080. The local Vite session used port 5173. |
| `.gitignore` | Exclusions for dependencies, local settings, caches and generated output. Some generated files are already tracked. |
| `README.md` | Contains only the project title. |
| `dist/index.html`, `dist/assets/index-CEH7fDWi.css`, `dist/assets/index-SQjiPW06.js` | Previously generated frontend output. The verification build used a separate temporary directory, so these files may lag the source. |

## Verification and remaining work

- A fresh Vite production bundle succeeded with a warning about a JavaScript chunk over 500 kB.
- TypeScript reported 3 errors in `src/data/readingAnalysis.ts` and 11 in `src/data/userProgress.ts`. The full npm build runs TypeScript first and remains blocked.
- Earlier local browser checks covered demo student login and signup, teacher and parent destinations, the student dashboard redirect, all three previews, mobile layout, returning to choices and beginner navigation.
- Live Firebase sessions, completed-student routing against real records, saved preferences across devices, microphone input, speech playback and backend transcription were not verified end to end.

The next priorities are to reconcile the reading types, verify Firebase profiles and route access, connect the recording and analysis workflow, store real results, and replace demo dashboard metrics with saved progress.
