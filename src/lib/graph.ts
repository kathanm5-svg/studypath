import type { ConceptNode, NodeStatus } from '../types/study';
import { calculateNodeMastery, isCardDue } from './sm2';

export const UNLOCK_MASTERY_THRESHOLD = 70;

export function buildNodeMap(nodes: ConceptNode[]): Map<string, ConceptNode> {
  return new Map(nodes.map((node) => [node.id, node]));
}

export function getNodeMastery(node: ConceptNode): number {
  return calculateNodeMastery(node.cards);
}

export function getDueCardCount(node: ConceptNode, now: number = Date.now()): number {
  return node.cards.filter((card) => isCardDue(card, now)).length;
}

/**
 * A node is unlocked when it has no prerequisites, OR every existing prerequisite
 * has mastery >= threshold (default 70%).
 */
export function isNodeUnlocked(
  node: ConceptNode,
  nodeMap: Map<string, ConceptNode>,
  threshold: number = UNLOCK_MASTERY_THRESHOLD,
): boolean {
  if (node.prerequisites.length === 0) return true;
  return node.prerequisites.every((prereqId) => {
    const prereq = nodeMap.get(prereqId);
    if (!prereq) return true;
    return getNodeMastery(prereq) >= threshold;
  });
}

export function getMissingPrerequisites(
  node: ConceptNode,
  nodeMap: Map<string, ConceptNode>,
  threshold: number = UNLOCK_MASTERY_THRESHOLD,
): ConceptNode[] {
  return node.prerequisites
    .map((id) => nodeMap.get(id))
    .filter((prereq): prereq is ConceptNode => Boolean(prereq && getNodeMastery(prereq) < threshold));
}

export function getNodeStatus(
  node: ConceptNode,
  nodeMap: Map<string, ConceptNode>,
  threshold: number = UNLOCK_MASTERY_THRESHOLD,
): NodeStatus {
  if (!isNodeUnlocked(node, nodeMap, threshold)) {
    return 'locked';
  }
  const mastery = getNodeMastery(node);
  if (mastery >= threshold) return 'mastered';
  if (mastery > 0) return 'in-progress';
  return 'unlocked';
}

export function getDependentNodes(nodeId: string, nodes: ConceptNode[]): ConceptNode[] {
  return nodes.filter((n) => n.prerequisites.includes(nodeId));
}

/**
 * Returns nodes that transitioned from locked -> unlocked between `beforeNodes` and `afterNodes`.
 */
export function getNewlyUnlockedNodes(
  beforeNodes: ConceptNode[],
  afterNodes: ConceptNode[],
  threshold: number = UNLOCK_MASTERY_THRESHOLD,
): ConceptNode[] {
  const beforeMap = buildNodeMap(beforeNodes);
  const afterMap = buildNodeMap(afterNodes);

  return afterNodes.filter((afterNode) => {
    const beforeNode = beforeMap.get(afterNode.id);
    if (!beforeNode) return false;
    const wasUnlocked = isNodeUnlocked(beforeNode, beforeMap, threshold);
    const nowUnlocked = isNodeUnlocked(afterNode, afterMap, threshold);
    return !wasUnlocked && nowUnlocked;
  });
}

/**
 * Detects whether assigning `newPrereqIds` to `targetNodeId` would introduce a cycle.
 */
export function wouldCreateCycle(
  nodes: ConceptNode[],
  targetNodeId: string,
  newPrereqIds: string[],
): boolean {
  if (newPrereqIds.includes(targetNodeId)) return true;

  const prereqLookup = new Map<string, string[]>();
  for (const node of nodes) {
    prereqLookup.set(node.id, node.id === targetNodeId ? newPrereqIds : node.prerequisites);
  }
  if (!prereqLookup.has(targetNodeId)) {
    prereqLookup.set(targetNodeId, newPrereqIds);
  }

  // DFS upstream from each proposed prerequisite; if we can reach targetNodeId, it's a cycle
  const visited = new Set<string>();
  const stack = [...newPrereqIds];
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (current === targetNodeId) return true;
    if (visited.has(current)) continue;
    visited.add(current);
    const parents = prereqLookup.get(current) ?? [];
    for (const parent of parents) {
      stack.push(parent);
    }
  }
  return false;
}

/**
 * Computes clean layered left-to-right coordinates for any prerequisite DAG.
 */
export function computeAutoLayout(nodes: ConceptNode[]): ConceptNode[] {
  const nodeMap = buildNodeMap(nodes);
  const depthMemo = new Map<string, number>();

  const getDepth = (id: string, trail = new Set<string>()): number => {
    if (depthMemo.has(id)) return depthMemo.get(id)!;
    if (trail.has(id)) return 0;
    const node = nodeMap.get(id);
    if (!node || node.prerequisites.length === 0) {
      depthMemo.set(id, 0);
      return 0;
    }
    trail.add(id);
    const maxParent = Math.max(
      ...node.prerequisites.map((pid) => (nodeMap.has(pid) ? getDepth(pid, new Set(trail)) + 1 : 0)),
    );
    depthMemo.set(id, maxParent);
    return maxParent;
  };

  const columns = new Map<number, ConceptNode[]>();
  for (const node of nodes) {
    const col = getDepth(node.id);
    const list = columns.get(col) ?? [];
    list.push(node);
    columns.set(col, list);
  }

  const colSpacing = 260;
  const rowSpacing = 155;
  const startX = 120;
  const centerY = 260;

  const positioned = new Map<string, { x: number; y: number }>();
  for (const [col, colNodes] of columns.entries()) {
    const totalHeight = (colNodes.length - 1) * rowSpacing;
    const startY = Math.max(95, centerY - totalHeight / 2);
    colNodes.forEach((node, idx) => {
      positioned.set(node.id, {
        x: startX + col * colSpacing,
        y: Math.round(startY + idx * rowSpacing),
      });
    });
  }

  return nodes.map((node) => {
    const pos = positioned.get(node.id);
    return pos ? { ...node, x: pos.x, y: pos.y } : node;
  });
}
