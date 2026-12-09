import type { ConfidenceRating, Flashcard } from '../types/study';

export const DAY_MS = 24 * 60 * 60 * 1000;
export const MIN_EASE_FACTOR = 1.3;
export const DEFAULT_EASE_FACTOR = 2.5;

/**
 * Maps 4-button UX confidence ratings to standard SM-2 quality (0–5):
 * 1 (Again) -> 1 (lapse / reset)
 * 2 (Hard)  -> 3 (recalled with effort)
 * 3 (Good)  -> 4 (recalled smoothly)
 * 4 (Easy)  -> 5 (instant recall)
 */
const RATING_TO_QUALITY: Record<ConfidenceRating, number> = {
  1: 1,
  2: 3,
  3: 4,
  4: 5,
};

export function createFlashcard(
  front: string,
  back: string,
  hint?: string,
  id?: string,
  now: number = Date.now(),
): Flashcard {
  return {
    id: id ?? `card-${Math.random().toString(36).slice(2, 10)}`,
    front: front.trim(),
    back: back.trim(),
    hint: hint?.trim() || undefined,
    easeFactor: DEFAULT_EASE_FACTOR,
    interval: 0,
    repetitions: 0,
    dueDate: now,
    reviewCount: 0,
  };
}

/**
 * Pure SM-2 interval scheduler with 4-level confidence rating.
 */
export function reviewCard(
  card: Flashcard,
  rating: ConfidenceRating,
  now: number = Date.now(),
): Flashcard {
  const quality = RATING_TO_QUALITY[rating];
  let { easeFactor, interval, repetitions } = card;

  // Update ease factor using canonical SM-2 formula
  const nextEase =
    easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  easeFactor = Math.max(MIN_EASE_FACTOR, Math.round(nextEase * 100) / 100);

  if (quality < 3) {
    // Lapse: reset repetitions and schedule for immediate re-review
    repetitions = 0;
    interval = 1;
  } else {
    repetitions += 1;
    if (repetitions === 1) {
      interval = rating === 4 ? 3 : 1;
    } else if (repetitions === 2) {
      interval = rating === 4 ? 7 : rating === 2 ? 4 : 6;
    } else {
      const multiplier =
        rating === 2 ? Math.max(1.2, easeFactor * 0.8) : rating === 4 ? easeFactor * 1.25 : easeFactor;
      interval = Math.max(1, Math.round(interval * multiplier));
    }
  }

  return {
    ...card,
    easeFactor,
    interval,
    repetitions,
    dueDate: now + interval * DAY_MS,
    lastRating: rating,
    reviewCount: card.reviewCount + 1,
  };
}

/**
 * Preview the human-readable next interval for a rating button.
 */
export function previewIntervalLabel(card: Flashcard, rating: ConfidenceRating): string {
  if (rating === 1) return 'Re-queue';
  const next = reviewCard(card, rating, 0);
  if (next.interval === 1) return '1 day';
  return `${next.interval} days`;
}

export function isCardDue(card: Flashcard, now: number = Date.now()): boolean {
  return card.reviewCount === 0 || card.dueDate <= now;
}

/**
 * Calculates a 0–100 mastery score for a single flashcard.
 * - Unreviewed or lapsed (rating 1): 0 (or 15 if reviewed before)
 * - 1st successful recall: Hard=55, Good=75, Easy=90
 * - 2+ consecutive recalls: scales smoothly up to 100
 */
export function calculateCardMastery(card: Flashcard): number {
  if (card.reviewCount === 0) return 0;
  if (card.repetitions === 0) return 15;

  if (card.repetitions === 1) {
    if (card.lastRating === 4) return 90;
    if (card.lastRating === 3) return 75;
    return 55;
  }

  if (card.repetitions === 2) {
    if (card.lastRating === 4) return 100;
    if (card.lastRating === 3) return 92;
    return 78;
  }

  const easeBonus = card.easeFactor >= 2.5 ? 100 : Math.min(100, Math.round(85 + (card.easeFactor - 1.3) * 12));
  return easeBonus;
}

/**
 * Calculates aggregate 0–100 mastery for a concept node from its flashcards.
 */
export function calculateNodeMastery(cards: Flashcard[]): number {
  if (cards.length === 0) return 0;
  const total = cards.reduce((sum, card) => sum + calculateCardMastery(card), 0);
  return Math.round(total / cards.length);
}
