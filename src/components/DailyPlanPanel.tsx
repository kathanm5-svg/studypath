import { Calendar, CheckCircle2, Clock, Flame, Play, Sparkles, TrendingUp } from 'lucide-react';
import type { DailyPlan, PacingStatus } from '../types/study';

interface DailyPlanPanelProps {
  examDate: string;
  dailyMinutes: number;
  plan: DailyPlan;
  onUpdateExamDate: (date: string) => void;
  onUpdateDailyMinutes: (minutes: number) => void;
  onStartTask: (nodeId: string, reviewAll?: boolean) => void;
  onSelectNode: (nodeId: string) => void;
}

const PACING_META: Record<
  PacingStatus,
  { label: string; description: string; tone: string }
> = {
  ready: {
    label: 'Exam Ready',
    description: 'You have mastered the curriculum with no overdue reviews today.',
    tone: 'ready',
  },
  'on-track': {
    label: 'On Track',
    description: 'Your daily budget comfortably covers remaining mastery before exam day.',
    tone: 'on-track',
  },
  tight: {
    label: 'Tight Schedule',
    description: 'Stay consistent daily — consider adding 10–15 extra minutes for review buffer.',
    tone: 'tight',
  },
  behind: {
    label: 'Behind Pace',
    description: 'Remaining study time exceeds available days at this budget. Increase daily minutes or focus on high-impact nodes.',
    tone: 'behind',
  },
};

export function DailyPlanPanel({
  examDate,
  dailyMinutes,
  plan,
  onUpdateExamDate,
  onUpdateDailyMinutes,
  onStartTask,
  onSelectNode,
}: DailyPlanPanelProps) {
  const pacing = PACING_META[plan.pacingStatus];

  return (
    <section className="planner-layout" aria-label="Daily study plan generator">
      <div className="panel planner-controls-panel">
        <h2 className="panel-title">Daily Study Plan Generator</h2>
        <p className="panel-subtitle">
          Set your exam date and realistic daily time budget. StudyPath prioritizes due spaced-repetition reviews and topics that unlock the most downstream concepts.
        </p>

        <div className="planner-inputs">
          <label className="field">
            <span className="field-icon-label">
              <Calendar size={15} aria-hidden="true" />
              Target Exam Date
            </span>
            <input
              type="date"
              value={examDate}
              onChange={(e) => onUpdateExamDate(e.target.value)}
            />
          </label>

          <div className="field">
            <div className="field-row-between">
              <label htmlFor="daily-minutes-slider" className="field-icon-label">
                <Clock size={15} aria-hidden="true" />
                Available Time / Day
              </label>
              <strong>{dailyMinutes} min</strong>
            </div>
            <input
              id="daily-minutes-slider"
              type="range"
              min={15}
              max={150}
              step={5}
              value={dailyMinutes}
              onChange={(e) => onUpdateDailyMinutes(Number(e.target.value))}
            />
            <div className="quick-minute-pills">
              {[20, 35, 60, 90].map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`seg-btn ${dailyMinutes === m ? 'is-active' : ''}`}
                  onClick={() => onUpdateDailyMinutes(m)}
                >
                  {m}m
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="planner-metrics-grid">
          <div className="metric-card">
            <span className="metric-label">Days Until Exam</span>
            <strong className="metric-value">{plan.daysUntilExam}</strong>
          </div>
          <div className="metric-card">
            <span className="metric-label">Readiness Score</span>
            <strong className="metric-value">{plan.readinessScore}%</strong>
          </div>
          <div className="metric-card">
            <span className="metric-label">Remaining Effort</span>
            <strong className="metric-value">~{plan.remainingStudyMinutes}m</strong>
          </div>
        </div>

        <div className={`pacing-banner tone-${pacing.tone}`} role="status">
          <TrendingUp size={18} aria-hidden="true" />
          <div>
            <strong>{pacing.label}</strong>
            <p>{pacing.description}</p>
          </div>
        </div>
      </div>

      <div className="panel planner-tasks-panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Today’s Time-Boxed Session</h2>
            <p className="panel-subtitle">
              {plan.totalPlannedMinutes} of {plan.dailyMinutes} min allocated across {plan.tasks.length}{' '}
              {plan.tasks.length === 1 ? 'focus block' : 'focus blocks'}.
            </p>
          </div>
          <span className="budget-pill">
            <Flame size={15} aria-hidden="true" />
            {plan.totalPlannedMinutes}m / {plan.dailyMinutes}m
          </span>
        </div>

        {plan.tasks.length === 0 ? (
          <div className="empty-state">
            <CheckCircle2 size={32} className="text-success" aria-hidden="true" />
            <h3>All Caught Up for Today!</h3>
            <p>
              Every unlocked topic is mastered and no spaced-repetition reviews are overdue. Great work!
            </p>
          </div>
        ) : (
          <ol className="task-list">
            {plan.tasks.map((task, idx) => (
              <li key={task.nodeId} className="task-card">
                <div className="task-order" aria-hidden="true">
                  {idx + 1}
                </div>
                <div className="task-main">
                  <div className="task-title-row">
                    <button
                      type="button"
                      className="task-title-link"
                      onClick={() => onSelectNode(task.nodeId)}
                    >
                      {task.nodeTitle}
                    </button>
                    <span className={`kind-badge kind-${task.kind}`}>
                      {task.kind === 'review' && <Sparkles size={12} aria-hidden="true" />}
                      {task.kind === 'review'
                        ? 'Spaced Review'
                        : task.kind === 'practice'
                          ? 'Continue Mastery'
                          : 'New Topic'}
                    </span>
                  </div>
                  <p className="task-reason">{task.reason}</p>
                  <div className="task-meta">
                    <span>
                      <Clock size={13} aria-hidden="true" /> {task.estimatedMinutes} min
                    </span>
                    <span>Mastery: {task.mastery}%</span>
                    <span>{task.dueCards} due</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onStartTask(task.nodeId, task.dueCards === 0)}
                >
                  <Play size={14} aria-hidden="true" />
                  Study Now
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
