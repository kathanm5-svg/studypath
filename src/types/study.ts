export type ConfidenceRating = 1 | 2 | 3 | 4;

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  hint?: string;
  /** SM-2 ease factor (minimum 1.3, default 2.5) */
  easeFactor: number;
  /** Days until next scheduled review */
  interval: number;
  /** Consecutive successful recalls */
  repetitions: number;
  /** Epoch ms timestamp when card is next due */
  dueDate: number;
  /** Last user confidence rating (1=Again, 2=Hard, 3=Good, 4=Easy) */
  lastRating?: ConfidenceRating;
  /** Total times reviewed */
  reviewCount: number;
}

export interface ConceptNode {
  id: string;
  title: string;
  description: string;
  prerequisites: string[];
  estimatedMinutes: number;
  /** Layout coordinates inside the SVG canvas */
  x: number;
  y: number;
  cards: Flashcard[];
  category?: string;
}

export type NodeStatus = 'locked' | 'unlocked' | 'in-progress' | 'mastered';

export interface Curriculum {
  id: string;
  name: string;
  subject: string;
  description: string;
  /** YYYY-MM-DD */
  examDate: string;
  dailyMinutes: number;
  nodes: ConceptNode[];
}

export interface AccessibilitySettings {
  highContrast: boolean;
  fontScale: 0.9 | 1 | 1.15 | 1.3;
  reducedMotion: boolean;
}

export type StudyTaskKind = 'review' | 'learn' | 'practice';

export interface StudyTask {
  nodeId: string;
  nodeTitle: string;
  kind: StudyTaskKind;
  estimatedMinutes: number;
  dueCards: number;
  mastery: number;
  priority: number;
  reason: string;
}

export type PacingStatus = 'ready' | 'on-track' | 'tight' | 'behind';

export interface DailyPlan {
  daysUntilExam: number;
  dailyMinutes: number;
  tasks: StudyTask[];
  totalPlannedMinutes: number;
  remainingStudyMinutes: number;
  readinessScore: number;
  pacingStatus: PacingStatus;
}
