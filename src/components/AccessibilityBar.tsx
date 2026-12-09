import { Contrast, Keyboard, Sparkles, Type } from 'lucide-react';
import type { AccessibilitySettings } from '../types/study';

interface AccessibilityBarProps {
  settings: AccessibilitySettings;
  onChange: (next: AccessibilitySettings) => void;
}

const FONT_SCALES: Array<{ value: AccessibilitySettings['fontScale']; label: string }> = [
  { value: 0.9, label: '90%' },
  { value: 1, label: '100%' },
  { value: 1.15, label: '115%' },
  { value: 1.3, label: '130%' },
];

export function AccessibilityBar({ settings, onChange }: AccessibilityBarProps) {
  return (
    <section
      className="a11y-bar"
      aria-label="Accessibility controls"
    >
      <div className="a11y-group">
        <button
          type="button"
          className={`a11y-toggle ${settings.highContrast ? 'is-active' : ''}`}
          aria-pressed={settings.highContrast}
          onClick={() => onChange({ ...settings, highContrast: !settings.highContrast })}
        >
          <Contrast size={16} aria-hidden="true" />
          <span>High Contrast: {settings.highContrast ? 'On' : 'Off'}</span>
        </button>

        <div className="a11y-scale" role="group" aria-label="Text size">
          <span className="a11y-label">
            <Type size={15} aria-hidden="true" />
            Font Size
          </span>
          <div className="segmented">
            {FONT_SCALES.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`seg-btn ${settings.fontScale === opt.value ? 'is-active' : ''}`}
                aria-pressed={settings.fontScale === opt.value}
                onClick={() => onChange({ ...settings, fontScale: opt.value })}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          className={`a11y-toggle ${settings.reducedMotion ? 'is-active' : ''}`}
          aria-pressed={settings.reducedMotion}
          onClick={() => onChange({ ...settings, reducedMotion: !settings.reducedMotion })}
        >
          <Sparkles size={16} aria-hidden="true" />
          <span>Reduced Motion: {settings.reducedMotion ? 'On' : 'Off'}</span>
        </button>
      </div>

      <div className="a11y-shortcuts" aria-label="Flashcard keyboard shortcuts">
        <Keyboard size={15} aria-hidden="true" />
        <span>
          Flashcards: <kbd>Space</kbd> Flip · <kbd>1</kbd>–<kbd>4</kbd> Rate · <kbd>H</kbd> Hint ·{' '}
          <kbd>Esc</kbd> Close
        </span>
      </div>
    </section>
  );
}
