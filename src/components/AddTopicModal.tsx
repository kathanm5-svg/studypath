import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { ConceptNode } from '../types/study';
import { wouldCreateCycle } from '../lib/graph';

interface AddTopicModalProps {
  existingNodes: ConceptNode[];
  onClose: () => void;
  onCreate: (payload: {
    title: string;
    description: string;
    category: string;
    estimatedMinutes: number;
    prerequisites: string[];
    starterCard: { front: string; back: string; hint: string };
  }) => void;
}

export function AddTopicModal({ existingNodes, onClose, onCreate }: AddTopicModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Custom');
  const [estimatedMinutes, setEstimatedMinutes] = useState(20);
  const [selectedPrereqs, setSelectedPrereqs] = useState<string[]>([]);
  const [cardFront, setCardFront] = useState('');
  const [cardBack, setCardBack] = useState('');
  const [cardHint, setCardHint] = useState('');
  const [error, setError] = useState<string | null>(null);

  const tempId = 'custom-preview-node';

  function togglePrereq(id: string) {
    setSelectedPrereqs((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a topic title.');
      return;
    }
    if (!cardFront.trim() || !cardBack.trim()) {
      setError('Add at least one starter flashcard (question & answer) so mastery can be tracked.');
      return;
    }
    if (wouldCreateCycle(existingNodes, tempId, selectedPrereqs)) {
      setError('Selected prerequisites would create a circular dependency.');
      return;
    }

    onCreate({
      title: title.trim(),
      description: description.trim() || 'Custom study topic.',
      category: category.trim() || 'Custom',
      estimatedMinutes: Math.max(5, Math.min(120, estimatedMinutes)),
      prerequisites: selectedPrereqs,
      starterCard: {
        front: cardFront.trim(),
        back: cardBack.trim(),
        hint: cardHint.trim(),
      },
    });
    onClose();
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-topic-heading"
    >
      <div className="form-modal">
        <header className="trainer-header">
          <div>
            <span className="trainer-eyebrow">Custom Concept Node</span>
            <h2 id="add-topic-heading" className="trainer-title">
              Add Topic to Concept Map
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close add topic dialog"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <form className="modal-form" onSubmit={handleSubmit}>
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}

          <div className="form-grid-2">
            <label className="field">
              <span>Topic Title *</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Dynamic Programming"
              />
            </label>
            <label className="field">
              <span>Estimated Study Minutes</span>
              <input
                type="number"
                min={5}
                max={120}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
              />
            </label>
          </div>

          <div className="form-grid-2">
            <label className="field">
              <span>Short Description</span>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Key subtopics covered in this node"
              />
            </label>
            <label className="field">
              <span>Category</span>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g., Algorithms"
              />
            </label>
          </div>

          <fieldset className="prereq-fieldset">
            <legend>Prerequisites (leave empty for a root topic)</legend>
            <div className="prereq-grid">
              {existingNodes.map((node) => (
                <label key={node.id} className="checkbox-pill">
                  <input
                    type="checkbox"
                    checked={selectedPrereqs.includes(node.id)}
                    onChange={() => togglePrereq(node.id)}
                  />
                  <span>{node.title}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="starter-card-box">
            <h3>Starter Flashcard *</h3>
            <label className="field">
              <span>Question (Front)</span>
              <textarea
                rows={2}
                required
                value={cardFront}
                onChange={(e) => setCardFront(e.target.value)}
                placeholder="What core concept should you recall?"
              />
            </label>
            <label className="field">
              <span>Answer (Back)</span>
              <textarea
                rows={2}
                required
                value={cardBack}
                onChange={(e) => setCardBack(e.target.value)}
                placeholder="Clear, concise answer"
              />
            </label>
            <label className="field">
              <span>Optional Hint</span>
              <input
                type="text"
                value={cardHint}
                onChange={(e) => setCardHint(e.target.value)}
                placeholder="Quick recall cue"
              />
            </label>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              <Plus size={16} aria-hidden="true" />
              Add Topic
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
