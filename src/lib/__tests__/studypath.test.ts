import { describe, expect, it } from 'vitest';
import {
  DAY_MS,
  MIN_EASE_FACTOR,
  calculateCardMastery,
  calculateNodeMastery,
  createFlashcard,
  isCardDue,
  reviewCard,
} from '../sm2';
import {
  UNLOCK_MASTERY_THRESHOLD,
  buildNodeMap,
  computeAutoLayout,
  getNewlyUnlockedNodes,
  getNodeStatus,
  isNodeUnlocked,
  wouldCreateCycle,
} from '../graph';
import { generateDailyPlan } from '../planner';
import type { ConceptNode } from '../../types/study';

describe('SM-2 Spaced Repetition Scheduler', () => {
  const baseNow = Date.UTC(2026, 0, 1, 12, 0, 0);

  it('schedules increasing intervals across consecutive Good (3) reviews', () => {
    let card = createFlashcard('Q1', 'A1', undefined, 'c1', baseNow);
    expect(isCardDue(card, baseNow)).toBe(true);

    // 1st Good review -> 1 day
    card = reviewCard(card, 3, baseNow);
    expect(card.repetitions).toBe(1);
    expect(card.interval).toBe(1);
    expect(card.dueDate).toBe(baseNow + 1 * DAY_MS);
    expect(isCardDue(card, baseNow + 1000)).toBe(false);

    // 2nd Good review -> 6 days
    const day1 = baseNow + 1 * DAY_MS;
    card = reviewCard(card, 3, day1);
    expect(card.repetitions).toBe(2);
    expect(card.interval).toBe(6);
    expect(card.dueDate).toBe(day1 + 6 * DAY_MS);

    // 3rd Good review -> interval * easeFactor (6 * 2.5 = 15)
    const day7 = day1 + 6 * DAY_MS;
    card = reviewCard(card, 3, day7);
    expect(card.repetitions).toBe(3);
    expect(card.interval).toBe(15);
  });

  it('resets repetitions and interval on Again (1) lapse while enforcing minimum ease factor', () => {
    let card = createFlashcard('Q2', 'A2', undefined, 'c2', baseNow);
    card = reviewCard(card, 4, baseNow);
    card = reviewCard(card, 4, baseNow + 3 * DAY_MS);
    expect(card.repetitions).toBe(2);

    // Repeated lapses should reset repetitions to 0 and never drop easeFactor below 1.3
    for (let i = 0; i < 6; i++) {
      card = reviewCard(card, 1, baseNow + (i + 10) * DAY_MS);
    }
    expect(card.repetitions).toBe(0);
    expect(card.interval).toBe(1);
    expect(card.easeFactor).toBeGreaterThanOrEqual(MIN_EASE_FACTOR);
  });

  it('rewards Easy (4) with longer initial intervals and higher ease factor', () => {
    const card = createFlashcard('Q3', 'A3', undefined, 'c3', baseNow);
    const reviewed = reviewCard(card, 4, baseNow);
    expect(reviewed.interval).toBe(3);
    expect(reviewed.easeFactor).toBeGreaterThan(2.5);
    expect(calculateCardMastery(reviewed)).toBe(90);
  });

  it('computes node mastery from flashcard states', () => {
    const c1 = reviewCard(createFlashcard('Q1', 'A1', undefined, 'c1', baseNow), 3, baseNow); // 75
    const c2 = reviewCard(createFlashcard('Q2', 'A2', undefined, 'c2', baseNow), 4, baseNow); // 90
    const c3 = createFlashcard('Q3', 'A3', undefined, 'c3', baseNow); // 0
    expect(calculateNodeMastery([c1, c2, c3])).toBe(55);
    expect(calculateNodeMastery([c1, c2])).toBe(83);
    expect(calculateNodeMastery([])).toBe(0);
  });
});

describe('Prerequisite Concept Graph Unlock Logic', () => {
  const baseNow = Date.UTC(2026, 0, 1, 12, 0, 0);

  function makeNode(
    id: string,
    prerequisites: string[],
    rating?: 1 | 2 | 3 | 4,
  ): ConceptNode {
    const card = createFlashcard(`Q-${id}`, `A-${id}`, undefined, `card-${id}`, baseNow);
    return {
      id,
      title: id,
      description: id,
      prerequisites,
      estimatedMinutes: 20,
      x: 0,
      y: 0,
      cards: [rating ? reviewCard(card, rating, baseNow) : card],
    };
  }

  it('unlocks root nodes immediately and keeps dependent nodes locked until prerequisites hit threshold', () => {
    const nodes = [
      makeNode('root', []),
      makeNode('child', ['root']),
      makeNode('grandchild', ['child']),
    ];
    const map = buildNodeMap(nodes);

    expect(getNodeStatus(nodes[0], map)).toBe('unlocked');
    expect(getNodeStatus(nodes[1], map)).toBe('locked');
    expect(getNodeStatus(nodes[2], map)).toBe('locked');

    // Partial progress (Hard = 55% < 70%) keeps child locked
    const partialNodes = [
      makeNode('root', [], 2),
      makeNode('child', ['root']),
      makeNode('grandchild', ['child']),
    ];
    const partialMap = buildNodeMap(partialNodes);
    expect(getNodeStatus(partialNodes[0], partialMap)).toBe('in-progress');
    expect(isNodeUnlocked(partialNodes[1], partialMap, UNLOCK_MASTERY_THRESHOLD)).toBe(false);

    // Mastered root (Good = 75% >= 70%) unlocks child, grandchild still locked
    const masteredNodes = [
      makeNode('root', [], 3),
      makeNode('child', ['root']),
      makeNode('grandchild', ['child']),
    ];
    const masteredMap = buildNodeMap(masteredNodes);
    expect(getNodeStatus(masteredNodes[0], masteredMap)).toBe('mastered');
    expect(getNodeStatus(masteredNodes[1], masteredMap)).toBe('unlocked');
    expect(getNodeStatus(masteredNodes[2], masteredMap)).toBe('locked');

    const newlyUnlocked = getNewlyUnlockedNodes(partialNodes, masteredNodes);
    expect(newlyUnlocked.map((n) => n.id)).toEqual(['child']);
  });

  it('requires ALL prerequisites to be mastered for multi-parent nodes', () => {
    const nodes = [
      makeNode('a', [], 3), // 75% mastered
      makeNode('b', [], 2), // 55% not mastered
      makeNode('merge', ['a', 'b']),
    ];
    const map = buildNodeMap(nodes);
    expect(isNodeUnlocked(nodes[2], map)).toBe(false);

    const bothMastered = [
      makeNode('a', [], 3),
      makeNode('b', [], 4),
      makeNode('merge', ['a', 'b']),
    ];
    expect(isNodeUnlocked(bothMastered[2], buildNodeMap(bothMastered))).toBe(true);
  });

  it('detects direct, indirect, and self-referential cycles', () => {
    const nodes = [
      makeNode('a', []),
      makeNode('b', ['a']),
      makeNode('c', ['b']),
    ];
    expect(wouldCreateCycle(nodes, 'a', ['a'])).toBe(true);
    expect(wouldCreateCycle(nodes, 'a', ['b'])).toBe(true);
    expect(wouldCreateCycle(nodes, 'a', ['c'])).toBe(true);
    expect(wouldCreateCycle(nodes, 'd', ['c'])).toBe(false);
  });

  it('computes non-overlapping layered coordinates for a DAG', () => {
    const nodes = [
      makeNode('a', []),
      makeNode('b', ['a']),
      makeNode('c', ['a']),
      makeNode('d', ['b', 'c']),
    ];
    const laidOut = computeAutoLayout(nodes);
    const byId = buildNodeMap(laidOut);
    expect(byId.get('a')!.x).toBeLessThan(byId.get('b')!.x);
    expect(byId.get('b')!.x).toBe(byId.get('c')!.x);
    expect(byId.get('b')!.y).not.toBe(byId.get('c')!.y);
    expect(byId.get('c')!.x).toBeLessThan(byId.get('d')!.x);
  });
});

describe('Daily Study Plan Generator', () => {
  const baseNow = Date.UTC(2026, 0, 1, 12, 0, 0);

  it('respects daily time budget and prioritizes due reviews over new topics', () => {
    const dueMasteredCard = reviewCard(
      createFlashcard('Q1', 'A1', undefined, 'c1', baseNow - 5 * DAY_MS),
      3,
      baseNow - 5 * DAY_MS,
    ); // interval 1 day -> due 4 days ago!

    const nodes: ConceptNode[] = [
      {
        id: 'n1',
        title: 'Foundations',
        description: 'Basics',
        prerequisites: [],
        estimatedMinutes: 20,
        x: 0,
        y: 0,
        cards: [dueMasteredCard],
      },
      {
        id: 'n2',
        title: 'Intermediate',
        description: 'Next step',
        prerequisites: ['n1'],
        estimatedMinutes: 25,
        x: 0,
        y: 0,
        cards: [createFlashcard('Q2', 'A2', undefined, 'c2', baseNow)],
      },
      {
        id: 'n3',
        title: 'Advanced',
        description: 'Locked',
        prerequisites: ['n2'],
        estimatedMinutes: 30,
        x: 0,
        y: 0,
        cards: [createFlashcard('Q3', 'A3', undefined, 'c3', baseNow)],
      },
    ];

    const plan = generateDailyPlan(nodes, '2026-01-15', 30, baseNow);
    expect(plan.totalPlannedMinutes).toBeLessThanOrEqual(30);
    expect(plan.tasks.length).toBeGreaterThan(0);
    // Due review on mastered node should come first
    expect(plan.tasks[0].nodeId).toBe('n1');
    expect(plan.tasks[0].kind).toBe('review');
    // Locked node n3 must never be scheduled
    expect(plan.tasks.some((t) => t.nodeId === 'n3')).toBe(false);
  });
});
