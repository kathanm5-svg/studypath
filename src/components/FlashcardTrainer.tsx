import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Eye,
  Lightbulb,
  RotateCw,
  Sparkles,
  X,
} from 'lucide-react';
import type { ConceptNode, ConfidenceRating, Flashcard } from '../types/study';
import { isCardDue, previewIntervalLabel } from '../lib/sm2';
import { UNLOCK_MASTERY_THRESHOLD, getNodeMastery } from '../lib/graph';

interface FlashcardTrainerProps {
  node: ConceptNode;
  reviewAll: boolean;
  newlyUnlockedTitles: string[];
  onRateCard: (nodeId: string, cardId: string, rating: ConfidenceRating) => void;
  onClose: () => void;
  onJumpToNode: (nodeId: string) => void;
  newlyUnlockedNodes: ConceptNode[];
}

const RATINGS: Array<{
  rating: ConfidenceRating;
  label: string;
  keyHint: string;
  tone: 'again' | 'hard' | 'good' | 'easy';
}> = [
  { rating: 1, label: 'Again', keyHint: '1', tone: 'again' },
  { rating: 2, label: 'Hard', keyHint: '2', tone: 'hard' },
  { rating: 3, label: 'Good', keyHint: '3', tone: 'good' },
  { rating: 4, label: 'Easy', keyHint: '4', tone: 'easy' },
];

export function FlashcardTrainer({
  node,
  reviewAll,
  newlyUnlockedNodes,
  onRateCard,
  onClose,
  onJumpToNode,
}: FlashcardTrainerProps) {
  const initialQueue = useMemo(() => {
    const due = node.cards.filter((c) => isCardDue(c)).map((c) => c.id);
    if (!reviewAll && due.length > 0) return due;
    return node.cards.map((c) => c.id);
    // Freeze initial queue for this session mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node.id, reviewAll]);

  const [queue, setQueue] = useState<string[]>(initialQueue);
  const [completedCount, setCompletedCount] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const currentCardId = queue[0] ?? null;
  const currentCard: Flashcard | undefined = node.cards.find((c) => c.id === currentCardId);
  const mastery = getNodeMastery(node);
  const totalSteps = completedCount + queue.length;

  const handleRate = useCallback(
    (rating: ConfidenceRating) => {
      if (!currentCard) return;
      onRateCard(node.id, currentCard.id, rating);
      setIsFlipped(false);
      setShowHint(false);

      setQueue((prev) => {
        const [, ...rest] = prev;
        // Re-queue lapsed cards at the end of the session so the student reinforces recall
        if (rating === 1) {
          return [...rest, currentCard.id];
        }
        return rest;
      });
      if (rating !== 1) {
        setCompletedCount((c) => c + 1);
      }
    },
    [currentCard, node.id, onRateCard],
  );

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (!currentCard) return;

      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        setIsFlipped((f) => !f);
        return;
      }

      if (e.key.toLowerCase() === 'h' && currentCard.hint) {
        e.preventDefault();
        setShowHint((h) => !h);
        return;
      }

      if (isFlipped && (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4')) {
        e.preventDefault();
        handleRate(Number(e.key) as ConfidenceRating);
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentCard, isFlipped, handleRate, onClose]);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trainer-heading"
    >
      <div className="trainer-modal">
        <header className="trainer-header">
          <div>
            <span className="trainer-eyebrow">Spaced Repetition Session (SM-2)</span>
            <h2 id="trainer-heading" className="trainer-title">
              {node.title}
            </h2>
          </div>
          <div className="trainer-header-right">
            <div className="trainer-mastery-pill" aria-live="polite">
              <span>Mastery:</span>
              <strong>{mastery}%</strong>
              {mastery >= UNLOCK_MASTERY_THRESHOLD && (
                <CheckCircle2 size={15} className="text-success" aria-hidden="true" />
              )}
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="Close flashcard trainer"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Session progress bar */}
        <div className="trainer-progress-wrap">
          <div className="trainer-progress-meta">
            <span>
              {currentCard
                ? `Card ${completedCount + 1} of ${totalSteps}`
                : `Session complete (${completedCount} reviewed)`}
            </span>
            <span>
              <kbd>Space</kbd> Flip · <kbd>1</kbd>–<kbd>4</kbd> Rate
            </span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill status-unlocked"
              style={{
                width: `${totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 100}%`,
              }}
            />
          </div>
        </div>

        {currentCard ? (
          <div className="trainer-body">
            <div
              className={`flashcard-stage ${isFlipped ? 'is-flipped' : ''}`}
              onClick={() => setIsFlipped((f) => !f)}
              role="button"
              tabIndex={0}
              aria-label={isFlipped ? 'Flashcard answer shown. Press Space to show question.' : 'Flashcard question. Press Space to reveal answer.'}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  setIsFlipped((f) => !f);
                }
              }}
            >
              <div className="flashcard-label-row">
                <span className="flashcard-side-badge">
                  {isFlipped ? 'Answer' : 'Question'}
                </span>
                <span className="flashcard-meta">
                  Reviews: {currentCard.reviewCount} · Ease: {currentCard.easeFactor.toFixed(2)}
                </span>
              </div>

              <div className="flashcard-content">
                <p className="flashcard-text">
                  {isFlipped ? currentCard.back : currentCard.front}
                </p>
              </div>

              {!isFlipped && currentCard.hint && showHint && (
                <div className="flashcard-hint-box" onClick={(e) => e.stopPropagation()}>
                  <Lightbulb size={15} aria-hidden="true" />
                  <span>{currentCard.hint}</span>
                </div>
              )}

              <div className="flashcard-tap-hint">
                <RotateCw size={14} aria-hidden="true" />
                <span>{isFlipped ? 'Click or press Space to view question' : 'Click or press Space to reveal answer'}</span>
              </div>
            </div>

            {!isFlipped ? (
              <div className="trainer-pre-flip-actions">
                {currentCard.hint && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setShowHint((h) => !h)}
                  >
                    <Lightbulb size={16} aria-hidden="true" />
                    {showHint ? 'Hide Hint (H)' : 'Show Hint (H)'}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={() => setIsFlipped(true)}
                >
                  <Eye size={16} aria-hidden="true" />
                  Reveal Answer (Space)
                </button>
              </div>
            ) : (
              <div className="rating-section" aria-label="Rate your recall confidence">
                <p className="rating-prompt">How confidently did you recall this?</p>
                <div className="rating-grid">
                  {RATINGS.map((opt) => (
                    <button
                      key={opt.rating}
                      type="button"
                      className={`rating-btn tone-${opt.tone}`}
                      onClick={() => handleRate(opt.rating)}
                    >
                      <span className="rating-top">
                        <kbd>{opt.keyHint}</kbd>
                        <strong>{opt.label}</strong>
                      </span>
                      <span className="rating-interval">
                        {previewIntervalLabel(currentCard, opt.rating)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="trainer-complete">
            <div className="complete-icon">
              <Award size={36} aria-hidden="true" />
            </div>
            <h3>Session Complete!</h3>
            <p>
              <strong>{node.title}</strong> is now at <strong>{mastery}% mastery</strong>.
            </p>

            {newlyUnlockedNodes.length > 0 && (
              <div className="unlock-celebration" role="status">
                <Sparkles size={18} aria-hidden="true" />
                <div>
                  <strong>New Topic{newlyUnlockedNodes.length > 1 ? 's' : ''} Unlocked!</strong>
                  <div className="unlock-buttons">
                    {newlyUnlockedNodes.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          onJumpToNode(u.id);
                          onClose();
                        }}
                      >
                        Explore {u.title}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <button type="button" className="btn btn-primary" onClick={onClose}>
              Back to Concept Map
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
