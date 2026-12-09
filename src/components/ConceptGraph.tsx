import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  LayoutGrid,
  Lock,
  Plus,
  RotateCcw,
  Unlock,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ConceptNode, NodeStatus } from '../types/study';
import {
  UNLOCK_MASTERY_THRESHOLD,
  buildNodeMap,
  getDueCardCount,
  getNodeMastery,
  getNodeStatus,
} from '../lib/graph';

interface ConceptGraphProps {
  nodes: ConceptNode[];
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onOpenAddTopic: () => void;
  onAutoLayout: () => void;
}

const NODE_W = 196;
const NODE_H = 92;

function statusLabel(status: NodeStatus): string {
  switch (status) {
    case 'locked':
      return 'Locked';
    case 'unlocked':
      return 'Unlocked';
    case 'in-progress':
      return 'In Progress';
    case 'mastered':
      return 'Mastered';
  }
}

export function ConceptGraph({
  nodes,
  selectedNodeId,
  onSelectNode,
  onOpenAddTopic,
  onAutoLayout,
}: ConceptGraphProps) {
  const [zoom, setZoom] = useState(1);

  const nodeMap = useMemo(() => buildNodeMap(nodes), [nodes]);

  const bounds = useMemo(() => {
    if (nodes.length === 0) return { width: 900, height: 500 };
    const maxX = Math.max(...nodes.map((n) => n.x)) + NODE_W / 2 + 80;
    const maxY = Math.max(...nodes.map((n) => n.y)) + NODE_H / 2 + 80;
    return {
      width: Math.max(880, maxX),
      height: Math.max(480, maxY),
    };
  }, [nodes]);

  const edges = useMemo(() => {
    const list: Array<{
      id: string;
      from: ConceptNode;
      to: ConceptNode;
      satisfied: boolean;
    }> = [];
    for (const node of nodes) {
      for (const prereqId of node.prerequisites) {
        const prereq = nodeMap.get(prereqId);
        if (!prereq) continue;
        list.push({
          id: `${prereq.id}->${node.id}`,
          from: prereq,
          to: node,
          satisfied: getNodeMastery(prereq) >= UNLOCK_MASTERY_THRESHOLD,
        });
      }
    }
    return list;
  }, [nodes, nodeMap]);

  return (
    <section className="panel graph-panel" aria-label="Interactive prerequisite concept graph">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Prerequisite Concept Map</h2>
          <p className="panel-subtitle">
            Master a topic to {UNLOCK_MASTERY_THRESHOLD}%+ to unlock dependent concepts. Click or Tab to any node.
          </p>
        </div>

        <div className="graph-toolbar">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onOpenAddTopic}
          >
            <Plus size={16} aria-hidden="true" />
            Add Topic
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onAutoLayout}
            title="Auto-arrange graph nodes"
          >
            <LayoutGrid size={15} aria-hidden="true" />
            Layout
          </button>
          <div className="zoom-controls" role="group" aria-label="Graph zoom controls">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.1).toFixed(2))))}
              aria-label="Zoom out"
              title="Zoom out"
            >
              <ZoomOut size={16} aria-hidden="true" />
            </button>
            <span className="zoom-readout">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setZoom((z) => Math.min(1.35, Number((z + 0.1).toFixed(2))))}
              aria-label="Zoom in"
              title="Zoom in"
            >
              <ZoomIn size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setZoom(1)}
              aria-label="Reset zoom"
              title="Reset zoom"
            >
              <RotateCcw size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div className="graph-legend" aria-label="Node status legend">
        <span className="legend-item">
          <span className="legend-dot status-mastered" /> Mastered (≥{UNLOCK_MASTERY_THRESHOLD}%)
        </span>
        <span className="legend-item">
          <span className="legend-dot status-in-progress" /> In Progress
        </span>
        <span className="legend-item">
          <span className="legend-dot status-unlocked" /> Unlocked
        </span>
        <span className="legend-item">
          <span className="legend-dot status-locked" /> Locked
        </span>
      </div>

      <div className="graph-scroll">
        <svg
          className="concept-svg"
          width={bounds.width * zoom}
          height={bounds.height * zoom}
          viewBox={`0 0 ${bounds.width} ${bounds.height}`}
          role="img"
          aria-label={`Concept dependency graph with ${nodes.length} topics`}
        >
          <defs>
            <marker
              id="arrow-satisfied"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" className="edge-arrow-satisfied" />
            </marker>
            <marker
              id="arrow-locked"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" className="edge-arrow-locked" />
            </marker>
          </defs>

          {/* Subtle dot grid background */}
          <pattern id="grid-dots" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.1" className="svg-grid-dot" />
          </pattern>
          <rect width={bounds.width} height={bounds.height} fill="url(#grid-dots)" />

          {/* Prerequisite edges */}
          <g aria-hidden="true">
            {edges.map((edge) => {
              const x1 = edge.from.x + NODE_W / 2;
              const y1 = edge.from.y;
              const x2 = edge.to.x - NODE_W / 2 - 4;
              const y2 = edge.to.y;
              const dx = Math.max(48, (x2 - x1) * 0.5);
              const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
              return (
                <path
                  key={edge.id}
                  d={d}
                  fill="none"
                  className={edge.satisfied ? 'graph-edge edge-satisfied' : 'graph-edge edge-locked'}
                  markerEnd={edge.satisfied ? 'url(#arrow-satisfied)' : 'url(#arrow-locked)'}
                />
              );
            })}
          </g>

          {/* Concept nodes */}
          {nodes.map((node) => {
            const status = getNodeStatus(node, nodeMap, UNLOCK_MASTERY_THRESHOLD);
            const mastery = getNodeMastery(node);
            const dueCount = getDueCardCount(node);
            const isSelected = node.id === selectedNodeId;
            const left = node.x - NODE_W / 2;
            const top = node.y - NODE_H / 2;
            const barWidth = NODE_W - 28;
            const fillWidth = Math.round((barWidth * mastery) / 100);

            return (
              <g
                key={node.id}
                transform={`translate(${left}, ${top})`}
                className={`svg-node status-${status} ${isSelected ? 'is-selected' : ''}`}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                aria-label={`${node.title}. Status: ${statusLabel(status)}. Mastery: ${mastery} percent. ${dueCount} flashcards due.`}
                onClick={() => onSelectNode(node.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectNode(node.id);
                  }
                }}
              >
                <rect
                  className="svg-node-card"
                  width={NODE_W}
                  height={NODE_H}
                  rx={14}
                  ry={14}
                />

                {/* Status icon & badge */}
                <g transform="translate(14, 14)" aria-hidden="true">
                  {status === 'locked' && <Lock size={14} className="svg-icon" />}
                  {status === 'unlocked' && <Unlock size={14} className="svg-icon" />}
                  {status === 'in-progress' && <Clock size={14} className="svg-icon" />}
                  {status === 'mastered' && <CheckCircle2 size={14} className="svg-icon" />}
                </g>

                <text x={34} y={25} className="svg-node-status">
                  {statusLabel(status)}
                </text>

                {status !== 'locked' && dueCount > 0 && (
                  <g transform={`translate(${NODE_W - 58}, 11)`}>
                    <rect width={46} height={18} rx={9} className="svg-due-pill" />
                    <text x={23} y={12.5} textAnchor="middle" className="svg-due-text">
                      {dueCount} due
                    </text>
                  </g>
                )}

                {/* Title */}
                <text x={14} y={50} className="svg-node-title">
                  {node.title.length > 22 ? `${node.title.slice(0, 21)}…` : node.title}
                </text>

                {/* Mastery bar */}
                <rect
                  x={14}
                  y={64}
                  width={barWidth}
                  height={7}
                  rx={3.5}
                  className="svg-progress-track"
                />
                {fillWidth > 0 && (
                  <rect
                    x={14}
                    y={64}
                    width={fillWidth}
                    height={7}
                    rx={3.5}
                    className="svg-progress-fill"
                  />
                )}

                <text x={14} y={84} className="svg-node-meta">
                  {mastery}% mastery · {node.cards.length} cards
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}
