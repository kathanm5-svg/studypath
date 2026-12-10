# StudyPath
> **Live Demo:** https://studypath-flame.vercel.app


**An accessible, adaptive prerequisite concept-map builder and SM-2 spaced repetition trainer for students.**

Built for the **[BUILD 4 ALL](https://build4all.devpost.com/)** hackathon (Education & Accessibility track).

---

## Problem

When students prepare for cumulative exams in subjects like Computer Science, Calculus, or Biology, they face three compounding obstacles:

1. **Hidden prerequisite gaps:** Linear to-do lists and flat flashcard decks treat every topic as equally accessible. Students waste hours struggling with advanced topics (like *Trees & Graphs* or *Chain Rule*) before mastering the foundational concepts they depend on.
2. **Inefficient cramming:** Without spaced repetition, concepts reviewed once are forgotten days before the exam.
3. **Unrealistic study plans & inaccessible tools:** Many study apps overwhelm learners with rigid schedules, lack keyboard-first navigation, or rely on low-contrast UIs that exclude students with visual or motor accessibility needs.

## Target Audience

- **High school and university students** preparing for cumulative exams, AP/IB courses, or technical interviews.
- **Self-learners** building custom learning roadmaps across STEM and humanities subjects.
- **Students with accessibility needs** (low vision, light sensitivity, motion sensitivity, or keyboard-only workflows) who benefit from WCAG-aligned high-contrast themes, live font scaling, and full keyboard controls.

## Solution

**StudyPath** combines a **Directed Acyclic Graph (DAG) prerequisite concept map**, an **SM-2 spaced repetition flashcard engine**, and a **time-boxed Daily Study Plan Generator** into a single zero-backend, privacy-first web application:

- **Interactive SVG Prerequisite Concept Graph**
  - Includes ready-to-use curricula for **CS Fundamentals**, **Calculus I**, and **Cell & Molecular Biology**, plus a **Custom Topic Builder** with cycle-detection validation and automatic layered DAG layout.
  - Visually distinguishes **Locked**, **Unlocked**, **In Progress**, and **Mastered (≥70%)** topics with directional dependency edges.
  - Mastering a topic automatically unlocks all downstream concepts whose prerequisites are satisfied.
- **SM-2 Spaced Repetition Flashcard & Quiz Trainer**
  - Tied directly to each concept node; rating cards (`1` Again, `2` Hard, `3` Good, `4` Easy) schedules future review intervals via the SM-2 algorithm and updates node mastery in real time.
  - Displays next-interval previews on every button and re-queues lapsed ("Again") cards within the session until recalled.
  - Celebrates newly unlocked dependent topics at the end of a session so students can immediately continue along their learning path.
- **Daily Study Plan Generator**
  - Takes a student's **target exam date** and **available minutes/day** (15–150 min) to generate a realistic, time-boxed daily session.
  - Prioritizes overdue spaced-repetition reviews first, followed by unlocked topics closest to the 70% threshold that unblock the most downstream concepts.
  - Reports live **Readiness Score**, **Remaining Effort**, and **Pacing Status** (`Exam Ready`, `On Track`, `Tight Schedule`, `Behind Pace`).
- **Accessibility-First Design & Local Persistence**
  - One-click **High Contrast Mode** (WCAG AAA dark/yellow-accent theme), **Font Scaling** (`90%`, `100%`, `115%`, `130%`), and **Reduced Motion** toggle.
  - Full **Keyboard Navigation** across the concept graph (`Tab` + `Enter`/`Space`) and flashcard trainer (`Space` flip, `1`–`4` confidence rating, `H` hint, `Esc` close), plus ARIA live announcements and a skip-to-content link.
  - Automatic **`localStorage`** persistence for all curricula, review history, custom topics/cards, and accessibility preferences.

## Tech Stack

- **Frontend:** React 18, TypeScript (strict mode), Vite 6
- **Visualization:** Custom interactive SVG DAG renderer with cubic Bezier edges and keyboard-focusable nodes
- **Icons & Styling:** `lucide-react`, semantic CSS custom properties (no heavy UI framework overhead)
- **Testing:** Vitest unit test suite covering SM-2 scheduling, mastery calculation, prerequisite unlock transitions, cycle detection, auto-layout, and daily plan time-boxing
- **Storage:** Client-side `localStorage` (zero server dependencies, works offline)

### Project Structure

```text
src/
├── components/
│   ├── AccessibilityBar.tsx   # High contrast, font scaling, reduced motion & shortcuts
│   ├── AddTopicModal.tsx      # Custom concept node creation with cycle validation
│   ├── ConceptGraph.tsx       # Interactive SVG prerequisite graph with zoom & layout
│   ├── DailyPlanPanel.tsx     # Time-boxed daily study plan generator & pacing status
│   ├── FlashcardTrainer.tsx   # Keyboard-accessible SM-2 flashcard session modal
│   └── NodeInspector.tsx      # Node mastery, prerequisites, dependents & card editor
├── data/
│   └── presets.ts             # CS Fundamentals, Calculus I, and Cell Biology presets
├── lib/
│   ├── graph.ts               # Prerequisite unlock logic, cycle detection & DAG layout
│   ├── planner.ts             # Daily time-boxed study plan generator
│   ├── sm2.ts                 # SM-2 spaced repetition algorithm & mastery scoring
│   ├── storage.ts             # Safe localStorage persistence
│   └── __tests__/
│       └── studypath.test.ts  # Automated Vitest unit tests
├── types/
│   └── study.ts               # Core TypeScript domain types
├── App.tsx
├── index.css
└── main.tsx
```

## Challenges & Limitations

### Challenges Solved
- **Coupling Spaced Repetition to Prerequisite Unlocking:** Classic SM-2 only tracks per-card intervals, not topic-level readiness. We designed a bounded `0–100%` mastery formula combining consecutive recalls, rating quality, and ease factor so that a topic unlocks dependents reliably once a student demonstrates ≥70% recall across its deck.
- **Preventing Broken Graphs in Custom Curricula:** Allowing students to add arbitrary prerequisites risks circular dependencies and overlapping SVG nodes. We implemented a DFS cycle detector (`wouldCreateCycle`) and a topological depth-based layered layout algorithm (`computeAutoLayout`).
- **Accessible Interactive Graphs:** SVG diagrams are often opaque to keyboard and screen-reader users. Every graph node is rendered as a focusable `role="button"` element with descriptive `aria-label` text summarizing status, mastery percentage, and due cards.

### Current Limitations
- **Local-only storage:** Progress is stored in browser `localStorage`, so data does not sync across devices yet (JSON import/export or optional cloud sync is a natural next step).
- **Self-reported recall:** Like Anki and standard SM-2 systems, mastery relies on honest self-rating rather than automated free-response grading.
- **Manual node dragging:** Graph positioning uses deterministic topological auto-layout rather than freeform drag-and-drop coordinates (chosen intentionally to keep layout predictable for keyboard navigation and high-zoom accessibility).

## Setup & Verification

### Prerequisites
- Node.js 18+ and npm

### Install & Run Locally
```bash
npm install
npm run dev
```

### Run Automated Tests
```bash
npm test
```

### Production Build
```bash
npm run build
```

> **Windows PowerShell tip:** If `npm` script execution is restricted by PowerShell policy, run `npm.cmd install`, `npm.cmd test`, and `npm.cmd run build`.
