import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Lock,
  Play,
  Plus,
  Trash2,
  Unlock,
} from 'lucide-react';
import type { ConceptNode } from '../types/study';
import {
  UNLOCK_MASTERY_THRESHOLD,
  buildNodeMap,
  getDependentNodes,
  getDueCardCount,
  getMissingPrerequisites,
  getNodeMastery,
  getNodeStatus,
} from '../lib/graph';
import { isCardDue } from '../lib/sm2';

interface NodeInspectorProps {
  nodes: ConceptNode[];
  selectedNode: ConceptNode | null;
  onSelectNode: (nodeId: string) => void;
  onStartStudy: (nodeId: string, reviewAll?: boolean) => void;
  onAddCard: (nodeId: string, front: string, back: string, hint: string) => void;
  onDeleteNode: (nodeId: string) => void;
}

export function NodeInspector({
  nodes,
  selectedNode,
  onSelectNode,
  onStartStudy,
  onAddCard,
  onDeleteNode,
}: NodeInspectorProps) {
  const [showAddCard, setShowAddCard] = useState(false);
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [hint, setHint] = useState('');

  if (!selectedNode) {
    return (
      <aside className="panel inspector-panel" aria-label="Topic details">
        <div className="empty-state">
          <BookOpen size={28} aria-hidden="true" />
          <h3>Select a Topic</h3>
          <p>Click any node on the concept map to inspect prerequisites, flashcards, and start studying.</p>
        </div>
      </aside>
    );
  }

  const nodeMap = buildNodeMap(nodes);
  const status = getNodeStatus(selectedNode, nodeMap, UNLOCK_MASTERY_THRESHOLD);
  const mastery = getNodeMastery(selectedNode);
  const dueCount = getDueCardCount(selectedNode);
  const missingPrereqs = getMissingPrerequisites(selectedNode, nodeMap, UNLOCK_MASTERY_THRESHOLD);
  const dependents = getDependentNodes(selectedNode.id, nodes);
  const isLocked = status === 'locked';

  function handleCreateCard(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedNode || !front.trim() || !back.trim()) return;
    onAddCard(selectedNode.id, front.trim(), back.trim(), hint.trim());
    setFront('');
    setBack('');
    setHint('');
    setShowAddCard(false);
  }

  return (
    <aside className="panel inspector-panel" aria-label={`Details for ${selectedNode.title}`}>
      <div className="inspector-top">
        <span className={`status-pill status-${status}`}>
          {status === 'locked' && <Lock size={13} aria-hidden="true" />}
          {status === 'unlocked' && <Unlock size={13} aria-hidden="true" />}
          {status === 'in-progress' && <Clock size={13} aria-hidden="true" />}
          {status === 'mastered' && <CheckCircle2 size={13} aria-hidden="true" />}
          {status === 'in-progress' ? 'In Progress' : status.charAt(0).toUpperCase() + status.slice(1)}
        </span>
        {selectedNode.category && <span className="category-chip">{selectedNode.category}</span>}
      </div>

      <h2 className="inspector-title">{selectedNode.title}</h2>
      <p className="inspector-desc">{selectedNode.description}</p>

      {/* Mastery meter */}
      <div className="mastery-box">
        <div className="mastery-row">
          <span>Topic Mastery</span>
          <strong>{mastery}%</strong>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-valuenow={mastery}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Topic mastery percentage"
        >
          <div
            className={`progress-fill status-${status}`}
            style={{ width: `${mastery}%` }}
          />
          <div
            className="threshold-marker"
            style={{ left: `${UNLOCK_MASTERY_THRESHOLD}%` }}
            title={`Unlock threshold: ${UNLOCK_MASTERY_THRESHOLD}%`}
          />
        </div>
        <p className="mastery-hint">
          {mastery >= UNLOCK_MASTERY_THRESHOLD
            ? 'Mastered! Dependent topics can now be unlocked.'
            : `Reach ${UNLOCK_MASTERY_THRESHOLD}% mastery to unlock dependent topics.`}
        </p>
      </div>

      {/* Primary study CTA */}
      <div className="inspector-actions">
        {isLocked ? (
          <div className="locked-notice" role="alert">
            <Lock size={16} aria-hidden="true" />
            <div>
              <strong>Topic Locked</strong>
              <p>
                Master prerequisite{missingPrereqs.length > 1 ? 's' : ''} first:{' '}
                {missingPrereqs.map((p, idx) => (
                  <span key={p.id}>
                    {idx > 0 && ', '}
                    <button
                      type="button"
                      className="inline-link"
                      onClick={() => onSelectNode(p.id)}
                    >
                      {p.title} ({getNodeMastery(p)}%)
                    </button>
                  </span>
                ))}
              </p>
            </div>
          </div>
        ) : (
          <div className="cta-stack">
            <button
              type="button"
              className="btn btn-primary btn-lg"
              disabled={selectedNode.cards.length === 0}
              onClick={() => onStartStudy(selectedNode.id, dueCount === 0)}
            >
              <Play size={16} aria-hidden="true" />
              {dueCount > 0
                ? `Study ${dueCount} Due ${dueCount === 1 ? 'Card' : 'Cards'}`
                : `Practice All ${selectedNode.cards.length} Cards`}
            </button>
            {dueCount > 0 && dueCount < selectedNode.cards.length && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onStartStudy(selectedNode.id, true)}
              >
                Practice Full Deck ({selectedNode.cards.length} cards)
              </button>
            )}
          </div>
        )}
      </div>

      {/* Prerequisites & Dependents */}
      <div className="relation-section">
        <div className="relation-group">
          <h3 className="section-label">Prerequisites</h3>
          {selectedNode.prerequisites.length === 0 ? (
            <p className="muted-sm">None — foundational starting topic.</p>
          ) : (
            <div className="chip-list">
              {selectedNode.prerequisites.map((pid) => {
                const prereq = nodeMap.get(pid);
                if (!prereq) return null;
                const pMastery = getNodeMastery(prereq);
                const met = pMastery >= UNLOCK_MASTERY_THRESHOLD;
                return (
                  <button
                    key={pid}
                    type="button"
                    className={`relation-chip ${met ? 'is-met' : 'is-unmet'}`}
                    onClick={() => onSelectNode(pid)}
                  >
                    {met ? <CheckCircle2 size={13} aria-hidden="true" /> : <Lock size={13} aria-hidden="true" />}
                    <span>{prereq.title}</span>
                    <span className="chip-pct">{pMastery}%</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="relation-group">
          <h3 className="section-label">Unlocks Next</h3>
          {dependents.length === 0 ? (
            <p className="muted-sm">Capstone topic in this curriculum.</p>
          ) : (
            <div className="chip-list">
              {dependents.map((dep) => (
                <button
                  key={dep.id}
                  type="button"
                  className="relation-chip"
                  onClick={() => onSelectNode(dep.id)}
                >
                  <ArrowRight size={13} aria-hidden="true" />
                  <span>{dep.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Flashcards list + Quick Add */}
      <div className="cards-section">
        <div className="section-header-row">
          <h3 className="section-label">
            Flashcards ({selectedNode.cards.length}) · ~{selectedNode.estimatedMinutes}m
          </h3>
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={() => setShowAddCard((v) => !v)}
          >
            <Plus size={14} aria-hidden="true" />
            {showAddCard ? 'Cancel' : 'Add Card'}
          </button>
        </div>

        {showAddCard && (
          <form className="mini-form" onSubmit={handleCreateCard}>
            <label className="field">
              <span>Question (Front)</span>
              <textarea
                rows={2}
                required
                value={front}
                onChange={(e) => setFront(e.target.value)}
                placeholder="e.g., What is the time complexity of..."
              />
            </label>
            <label className="field">
              <span>Answer (Back)</span>
              <textarea
                rows={2}
                required
                value={back}
                onChange={(e) => setBack(e.target.value)}
                placeholder="Concise, clear explanation..."
              />
            </label>
            <label className="field">
              <span>Optional Hint</span>
              <input
                type="text"
                value={hint}
                onChange={(e) => setHint(e.target.value)}
                placeholder="Memory cue or formula hint"
              />
            </label>
            <button type="submit" className="btn btn-primary btn-sm">
              Save Flashcard
            </button>
          </form>
        )}

        <ul className="card-preview-list">
          {selectedNode.cards.map((card) => {
            const due = isCardDue(card);
            return (
              <li key={card.id} className="card-preview-item">
                <p className="card-preview-q">{card.front}</p>
                <div className="card-preview-meta">
                  <span className={due ? 'badge-due' : 'badge-ok'}>
                    {due ? 'Due now' : `Next in ${card.interval}d`}
                  </span>
                  <span>EF {card.easeFactor.toFixed(2)}</span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {nodes.length > 1 && (
        <div className="inspector-footer">
          <button
            type="button"
            className="btn btn-danger-ghost btn-xs"
            onClick={() => onDeleteNode(selectedNode.id)}
          >
            <Trash2 size={14} aria-hidden="true" />
            Remove Topic
          </button>
        </div>
      )}
    </aside>
  );
}
