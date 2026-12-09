import { useEffect, useMemo, useState } from 'react';
import {
  Accessibility,
  CalendarClock,
  CheckCircle2,
  GitBranch,
  GraduationCap,
  RotateCcw,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type {
  AccessibilitySettings,
  ConceptNode,
  ConfidenceRating,
  Curriculum,
} from './types/study';
import { createPresetCurricula } from './data/presets';
import {
  loadA11ySettings,
  loadActiveCurriculumId,
  loadCurricula,
  saveA11ySettings,
  saveActiveCurriculumId,
  saveCurricula,
} from './lib/storage';
import {
  UNLOCK_MASTERY_THRESHOLD,
  buildNodeMap,
  computeAutoLayout,
  getDueCardCount,
  getNewlyUnlockedNodes,
  getNodeStatus,
} from './lib/graph';
import { createFlashcard, reviewCard } from './lib/sm2';
import { generateDailyPlan } from './lib/planner';
import { AccessibilityBar } from './components/AccessibilityBar';
import { ConceptGraph } from './components/ConceptGraph';
import { NodeInspector } from './components/NodeInspector';
import { FlashcardTrainer } from './components/FlashcardTrainer';
import { DailyPlanPanel } from './components/DailyPlanPanel';
import { AddTopicModal } from './components/AddTopicModal';

type WorkspaceTab = 'map' | 'plan';

export function App() {
  const [curricula, setCurricula] = useState<Curriculum[]>(() =>
    loadCurricula(createPresetCurricula()),
  );
  const [activeId, setActiveId] = useState<string>(() =>
    loadActiveCurriculumId('preset-cs'),
  );
  const [a11y, setA11y] = useState<AccessibilitySettings>(() => loadA11ySettings());
  const [showA11yBar, setShowA11yBar] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('map');

  const activeCurriculum = useMemo(
    () => curricula.find((c) => c.id === activeId) ?? curricula[0],
    [curricula, activeId],
  );

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    () => activeCurriculum?.nodes[0]?.id ?? null,
  );
  const [studySession, setStudySession] = useState<{
    nodeId: string;
    reviewAll: boolean;
    newlyUnlockedIds: string[];
  } | null>(null);
  const [showAddTopic, setShowAddTopic] = useState(false);
  const [announcement, setAnnouncement] = useState<string | null>(null);

  // Persist state to localStorage
  useEffect(() => {
    saveCurricula(curricula);
  }, [curricula]);

  useEffect(() => {
    saveActiveCurriculumId(activeId);
  }, [activeId]);

  useEffect(() => {
    saveA11ySettings(a11y);
    document.documentElement.dataset.highContrast = String(a11y.highContrast);
    document.documentElement.dataset.reducedMotion = String(a11y.reducedMotion);
    document.documentElement.style.setProperty('--font-scale', String(a11y.fontScale));
  }, [a11y]);

  // Keep selected node valid when switching curricula
  useEffect(() => {
    if (!activeCurriculum) return;
    const exists = activeCurriculum.nodes.some((n) => n.id === selectedNodeId);
    if (!exists) {
      setSelectedNodeId(activeCurriculum.nodes[0]?.id ?? null);
    }
  }, [activeCurriculum, selectedNodeId]);

  // Auto-dismiss visual toast after 5 seconds
  useEffect(() => {
    if (!announcement) return;
    const timer = window.setTimeout(() => setAnnouncement(null), 5000);
    return () => window.clearTimeout(timer);
  }, [announcement]);

  const selectedNode = useMemo(
    () => activeCurriculum?.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [activeCurriculum, selectedNodeId],
  );

  const dailyPlan = useMemo(
    () =>
      generateDailyPlan(
        activeCurriculum.nodes,
        activeCurriculum.examDate,
        activeCurriculum.dailyMinutes,
      ),
    [activeCurriculum],
  );

  const stats = useMemo(() => {
    const map = buildNodeMap(activeCurriculum.nodes);
    let mastered = 0;
    let unlocked = 0;
    let dueCards = 0;

    for (const node of activeCurriculum.nodes) {
      const status = getNodeStatus(node, map, UNLOCK_MASTERY_THRESHOLD);
      if (status === 'mastered') mastered += 1;
      if (status !== 'locked') {
        unlocked += 1;
        dueCards += getDueCardCount(node);
      }
    }

    return {
      total: activeCurriculum.nodes.length,
      mastered,
      unlocked,
      dueCards,
    };
  }, [activeCurriculum]);

  function updateActiveCurriculum(updater: (curr: Curriculum) => Curriculum) {
    setCurricula((prev) =>
      prev.map((c) => (c.id === activeCurriculum.id ? updater(c) : c)),
    );
  }

  function handleRateCard(nodeId: string, cardId: string, rating: ConfidenceRating) {
    let unlockedInThisStep: ConceptNode[] = [];

    updateActiveCurriculum((curr) => {
      const nextNodes = curr.nodes.map((node) => {
        if (node.id !== nodeId) return node;
        return {
          ...node,
          cards: node.cards.map((card) =>
            card.id === cardId ? reviewCard(card, rating) : card,
          ),
        };
      });

      unlockedInThisStep = getNewlyUnlockedNodes(
        curr.nodes,
        nextNodes,
        UNLOCK_MASTERY_THRESHOLD,
      );

      return { ...curr, nodes: nextNodes };
    });

    if (unlockedInThisStep.length > 0) {
      const titles = unlockedInThisStep.map((n) => n.title).join(', ');
      setAnnouncement(`Unlocked new topic${unlockedInThisStep.length > 1 ? 's' : ''}: ${titles}!`);
      setStudySession((prev) =>
        prev
          ? {
              ...prev,
              newlyUnlockedIds: Array.from(
                new Set([...prev.newlyUnlockedIds, ...unlockedInThisStep.map((n) => n.id)]),
              ),
            }
          : prev,
      );
    }
  }

  function handleAddCard(nodeId: string, front: string, back: string, hint: string) {
    updateActiveCurriculum((curr) => ({
      ...curr,
      nodes: curr.nodes.map((n) =>
        n.id === nodeId
          ? { ...n, cards: [...n.cards, createFlashcard(front, back, hint)] }
          : n,
      ),
    }));
    setAnnouncement('Added new flashcard to topic.');
  }

  function handleCreateTopic(payload: {
    title: string;
    description: string;
    category: string;
    estimatedMinutes: number;
    prerequisites: string[];
    starterCard: { front: string; back: string; hint: string };
  }) {
    const newId = `custom-${Date.now().toString(36)}`;
    const newNode: ConceptNode = {
      id: newId,
      title: payload.title,
      description: payload.description,
      category: payload.category,
      estimatedMinutes: payload.estimatedMinutes,
      prerequisites: payload.prerequisites,
      x: 0,
      y: 0,
      cards: [
        createFlashcard(
          payload.starterCard.front,
          payload.starterCard.back,
          payload.starterCard.hint,
        ),
      ],
    };

    updateActiveCurriculum((curr) => ({
      ...curr,
      nodes: computeAutoLayout([...curr.nodes, newNode]),
    }));
    setSelectedNodeId(newId);
    setAnnouncement(`Added "${payload.title}" to the concept map.`);
  }

  function handleDeleteNode(nodeId: string) {
    updateActiveCurriculum((curr) => {
      const filtered = curr.nodes
        .filter((n) => n.id !== nodeId)
        .map((n) => ({
          ...n,
          prerequisites: n.prerequisites.filter((pid) => pid !== nodeId),
        }));
      return { ...curr, nodes: computeAutoLayout(filtered) };
    });
    setAnnouncement('Removed topic from concept map.');
  }

  function handleAutoLayout() {
    updateActiveCurriculum((curr) => ({
      ...curr,
      nodes: computeAutoLayout(curr.nodes),
    }));
  }

  function handleSimulateProgress() {
    updateActiveCurriculum((curr) => {
      const nextNodes = curr.nodes.map((node, index) => {
        if (index === 0) {
          // Master the root node (all cards rated Easy/Good)
          return {
            ...node,
            cards: node.cards.map((c) => reviewCard(c, 4)),
          };
        }
        if (index === 1) {
          // Put second node in-progress (~50% mastery)
          return {
            ...node,
            cards: node.cards.map((c, ci) => (ci === 0 ? reviewCard(c, 3) : ci === 1 ? reviewCard(c, 2) : c)),
          };
        }
        return node;
      });
      return { ...curr, nodes: nextNodes };
    });
    setAnnouncement('Simulated demo mastery on foundational topics — dependent concepts unlocked!');
  }

  function handleResetCurriculum() {
    const freshPresets = createPresetCurricula();
    const freshMatch = freshPresets.find((p) => p.id === activeCurriculum.id);
    if (freshMatch) {
      updateActiveCurriculum(() => freshMatch);
      setSelectedNodeId(freshMatch.nodes[0]?.id ?? null);
      setAnnouncement(`Reset "${freshMatch.name}" to a fresh start.`);
    }
  }

  const activeStudyNode = studySession
    ? activeCurriculum.nodes.find((n) => n.id === studySession.nodeId) ?? null
    : null;

  const newlyUnlockedInSession = useMemo(() => {
    if (!studySession) return [];
    const idSet = new Set(studySession.newlyUnlockedIds);
    return activeCurriculum.nodes.filter((n) => idSet.has(n.id));
  }, [studySession, activeCurriculum.nodes]);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <header className="top-header">
        <div className="brand-cluster">
          <div className="brand-mark" aria-hidden="true">
            <GraduationCap size={22} />
          </div>
          <div>
            <h1 className="brand-title">StudyPath</h1>
            <p className="brand-tagline">Adaptive Concept Map &amp; Spaced Repetition</p>
          </div>
        </div>

        <nav className="curriculum-switcher" aria-label="Select subject preset">
          {curricula.map((curr) => (
            <button
              key={curr.id}
              type="button"
              className={`preset-tab ${curr.id === activeCurriculum.id ? 'is-active' : ''}`}
              aria-current={curr.id === activeCurriculum.id ? 'page' : undefined}
              onClick={() => setActiveId(curr.id)}
            >
              {curr.name}
            </button>
          ))}
        </nav>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleSimulateProgress}
            title="Simulate mastery on foundational topics to preview unlocking"
          >
            <Wand2 size={15} aria-hidden="true" />
            Demo Progress
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleResetCurriculum}
            title="Reset current subject progress"
          >
            <RotateCcw size={15} aria-hidden="true" />
            Reset
          </button>
          <button
            type="button"
            className={`btn btn-sm ${showA11yBar ? 'btn-primary' : 'btn-secondary'}`}
            aria-expanded={showA11yBar}
            onClick={() => setShowA11yBar((v) => !v)}
          >
            <Accessibility size={16} aria-hidden="true" />
            Accessibility
          </button>
        </div>
      </header>

      {showA11yBar && <AccessibilityBar settings={a11y} onChange={setA11y} />}

      {/* Live status & workspace navigation strip */}
      <div className="workspace-strip">
        <div className="view-tabs" role="tablist" aria-label="Workspace views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'map'}
            className={`view-tab ${activeTab === 'map' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('map')}
          >
            <GitBranch size={16} aria-hidden="true" />
            Concept Map
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'plan'}
            className={`view-tab ${activeTab === 'plan' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('plan')}
          >
            <CalendarClock size={16} aria-hidden="true" />
            Daily Study Plan
            <span className="tab-pill">
              {dailyPlan.tasks.length} · {dailyPlan.totalPlannedMinutes}m
            </span>
          </button>
        </div>

        <div className="summary-pills" aria-label="Curriculum progress summary">
          <span className="summary-pill">
            <CheckCircle2 size={14} aria-hidden="true" />
            <strong>{stats.mastered}/{stats.total}</strong> Mastered
          </span>
          <span className="summary-pill">
            <strong>{stats.unlocked}/{stats.total}</strong> Unlocked
          </span>
          <span className="summary-pill">
            <strong>{stats.dueCards}</strong> Due Cards
          </span>
          <span className="summary-pill accent">
            Readiness: <strong>{dailyPlan.readinessScore}%</strong>
          </span>
        </div>
      </div>

      {announcement && (
        <div className="toast-banner" role="status" aria-live="polite">
          <Sparkles size={16} aria-hidden="true" />
          <span>{announcement}</span>
        </div>
      )}

      <main id="main-content" className="main-workspace">
        {activeTab === 'map' ? (
          <div className="map-grid">
            <ConceptGraph
              nodes={activeCurriculum.nodes}
              selectedNodeId={selectedNode?.id ?? null}
              onSelectNode={setSelectedNodeId}
              onOpenAddTopic={() => setShowAddTopic(true)}
              onAutoLayout={handleAutoLayout}
            />
            <NodeInspector
              nodes={activeCurriculum.nodes}
              selectedNode={selectedNode}
              onSelectNode={setSelectedNodeId}
              onStartStudy={(nodeId, reviewAll = false) =>
                setStudySession({ nodeId, reviewAll, newlyUnlockedIds: [] })
              }
              onAddCard={handleAddCard}
              onDeleteNode={handleDeleteNode}
            />
          </div>
        ) : (
          <DailyPlanPanel
            examDate={activeCurriculum.examDate}
            dailyMinutes={activeCurriculum.dailyMinutes}
            plan={dailyPlan}
            onUpdateExamDate={(examDate) =>
              updateActiveCurriculum((curr) => ({ ...curr, examDate }))
            }
            onUpdateDailyMinutes={(dailyMinutes) =>
              updateActiveCurriculum((curr) => ({ ...curr, dailyMinutes }))
            }
            onStartTask={(nodeId, reviewAll = false) =>
              setStudySession({ nodeId, reviewAll, newlyUnlockedIds: [] })
            }
            onSelectNode={(nodeId) => {
              setSelectedNodeId(nodeId);
              setActiveTab('map');
            }}
          />
        )}
      </main>

      {activeStudyNode && studySession && (
        <FlashcardTrainer
          node={activeStudyNode}
          reviewAll={studySession.reviewAll}
          newlyUnlockedTitles={newlyUnlockedInSession.map((n) => n.title)}
          newlyUnlockedNodes={newlyUnlockedInSession}
          onRateCard={handleRateCard}
          onClose={() => setStudySession(null)}
          onJumpToNode={(id) => {
            setSelectedNodeId(id);
            setActiveTab('map');
          }}
        />
      )}

      {showAddTopic && (
        <AddTopicModal
          existingNodes={activeCurriculum.nodes}
          onClose={() => setShowAddTopic(false)}
          onCreate={handleCreateTopic}
        />
      )}
    </div>
  );
}

export default App;
