import type { ConceptNode, DailyPlan, PacingStatus, StudyTask } from '../types/study';
import {
  UNLOCK_MASTERY_THRESHOLD,
  buildNodeMap,
  getDependentNodes,
  getDueCardCount,
  getNodeMastery,
  getNodeStatus,
} from './graph';
import { DAY_MS } from './sm2';

export function getDaysUntilExam(examDate: string, now: number = Date.now()): number {
  const parsed = Date.parse(`${examDate}T23:59:59`);
  if (Number.isNaN(parsed)) return 14;
  const diffDays = Math.ceil((parsed - now) / DAY_MS);
  return Math.max(1, diffDays);
}

/**
 * Generates a realistic time-boxed daily study plan based on:
 * - Due spaced-repetition reviews (highest priority to prevent forgetting)
 * - Unlocked in-progress topics closest to unlocking dependent concepts
 * - Unlocked new topics that unblock downstream concepts
 */
export function generateDailyPlan(
  nodes: ConceptNode[],
  examDate: string,
  dailyMinutes: number,
  now: number = Date.now(),
): DailyPlan {
  const safeDailyMinutes = Math.max(10, Math.min(360, Math.round(dailyMinutes)));
  const daysUntilExam = getDaysUntilExam(examDate, now);
  const nodeMap = buildNodeMap(nodes);

  // Weighted readiness across all nodes
  const totalWeight = nodes.reduce((sum, n) => sum + Math.max(1, n.estimatedMinutes), 0);
  const weightedMastery = nodes.reduce(
    (sum, n) => sum + getNodeMastery(n) * Math.max(1, n.estimatedMinutes),
    0,
  );
  const readinessScore = totalWeight > 0 ? Math.round(weightedMastery / totalWeight) : 0;

  // Estimate remaining study minutes across the entire curriculum
  const remainingStudyMinutes = nodes.reduce((sum, n) => {
    const mastery = getNodeMastery(n);
    const remainingFraction = Math.max(0, (100 - mastery) / 100);
    return sum + Math.round(n.estimatedMinutes * remainingFraction);
  }, 0);

  const candidates: StudyTask[] = [];

  for (const node of nodes) {
    const status = getNodeStatus(node, nodeMap, UNLOCK_MASTERY_THRESHOLD);
    if (status === 'locked') continue;

    const mastery = getNodeMastery(node);
    const dueCards = getDueCardCount(node, now);
    const downstreamCount = getDependentNodes(node.id, nodes).length;

    if (status === 'mastered') {
      if (dueCards > 0) {
        const minutes = Math.max(5, Math.min(15, dueCards * 3));
        candidates.push({
          nodeId: node.id,
          nodeTitle: node.title,
          kind: 'review',
          estimatedMinutes: minutes,
          dueCards,
          mastery,
          priority: 100 + dueCards * 5,
          reason: `${dueCards} spaced-repetition ${dueCards === 1 ? 'card' : 'cards'} due`,
        });
      }
      continue;
    }

    if (status === 'in-progress') {
      const remaining = Math.max(
        8,
        Math.round(node.estimatedMinutes * ((100 - mastery) / 100)),
      );
      const proximityBonus = mastery >= 40 ? 15 : 0;
      candidates.push({
        nodeId: node.id,
        nodeTitle: node.title,
        kind: 'practice',
        estimatedMinutes: remaining,
        dueCards,
        mastery,
        priority: 80 + downstreamCount * 10 + proximityBonus,
        reason:
          downstreamCount > 0
            ? `${mastery}% mastered — reach ${UNLOCK_MASTERY_THRESHOLD}% to unlock ${downstreamCount} ${downstreamCount === 1 ? 'topic' : 'topics'}`
            : `${mastery}% mastered — push to ${UNLOCK_MASTERY_THRESHOLD}%`,
      });
      continue;
    }

    // status === 'unlocked' (fresh topic)
    candidates.push({
      nodeId: node.id,
      nodeTitle: node.title,
      kind: 'learn',
      estimatedMinutes: Math.max(10, node.estimatedMinutes),
      dueCards,
      mastery,
      priority: 60 + downstreamCount * 12,
      reason:
        downstreamCount > 0
          ? `Foundational topic — unlocks ${downstreamCount} downstream ${downstreamCount === 1 ? 'topic' : 'topics'}`
          : 'Ready to learn',
    });
  }

  candidates.sort((a, b) => b.priority - a.priority || a.estimatedMinutes - b.estimatedMinutes);

  const tasks: StudyTask[] = [];
  let budgetLeft = safeDailyMinutes;

  for (const candidate of candidates) {
    if (budgetLeft < 5) break;
    if (candidate.estimatedMinutes <= budgetLeft) {
      tasks.push(candidate);
      budgetLeft -= candidate.estimatedMinutes;
    } else if (tasks.length === 0 || budgetLeft >= 10) {
      // Time-box a focused sprint on the next highest-priority topic
      tasks.push({
        ...candidate,
        estimatedMinutes: budgetLeft,
        reason: `${candidate.reason} (time-boxed sprint)`,
      });
      budgetLeft = 0;
      break;
    }
  }

  const totalPlannedMinutes = tasks.reduce((sum, t) => sum + t.estimatedMinutes, 0);
  const totalAvailableBeforeExam = daysUntilExam * safeDailyMinutes;

  let pacingStatus: PacingStatus;
  if (readinessScore >= 85 && tasks.length === 0) {
    pacingStatus = 'ready';
  } else if (remainingStudyMinutes <= totalAvailableBeforeExam * 0.7) {
    pacingStatus = 'on-track';
  } else if (remainingStudyMinutes <= totalAvailableBeforeExam) {
    pacingStatus = 'tight';
  } else {
    pacingStatus = 'behind';
  }

  return {
    daysUntilExam,
    dailyMinutes: safeDailyMinutes,
    tasks,
    totalPlannedMinutes,
    remainingStudyMinutes,
    readinessScore,
    pacingStatus,
  };
}
