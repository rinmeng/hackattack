// Fusion, tiers, hard rules and context. Pure.

import type { NwEventStatus, NwRole, NwRuleRow, NwTier } from '@/lib/types';

import { RULE_Z_THRESHOLD, Z_THRESHOLD } from './constants';
import { dayOfWeek, minuteOfDay } from './time';

const TIERS: readonly NwTier[] = ['log', 'notify', 'escalate'];

/** Context notes stored on events. */
export const CONTEXT_DOWNGRADE = 'arrival window, entrance first: one tier down';
export const CONTEXT_UPGRADE =
  'interior activity with no entrance activity first: one tier up';

export function tierRank(t: NwTier): number {
  return TIERS.indexOf(t);
}

export function maxTier(a: NwTier, b: NwTier): NwTier {
  return tierRank(a) >= tierRank(b) ? a : b;
}

export function isTier(value: string): value is NwTier {
  return TIERS.some((t) => t === value);
}

function shift(t: NwTier, by: number): NwTier {
  return TIERS[Math.min(TIERS.length - 1, Math.max(0, tierRank(t) + by))];
}

export function initialStatus(tier: NwTier): NwEventStatus {
  if (tier === 'log') return 'auto_logged';
  return tier === 'escalate' ? 'escalated' : 'pending';
}

/** True when an enabled rule covers this room at this local time. */
export function ruleMatches(rule: NwRuleRow, room: string, ms: number): boolean {
  if (!rule.enabled) return false;
  if (rule.room.trim().toLowerCase() !== room.trim().toLowerCase()) return false;
  const minute = minuteOfDay(ms);
  const day = dayOfWeek(ms);
  const { start_minute: start, end_minute: end } = rule;
  if (start <= end) return rule.days.includes(day) && minute >= start && minute < end;
  // Crosses midnight: the part after midnight belongs to the previous day's window.
  if (minute >= start) return rule.days.includes(day);
  if (minute < end) return rule.days.includes((day + 6) % 7);
  return false;
}

export function ruleAction(rule: NwRuleRow): NwTier {
  return rule.action === 'escalate' ? 'escalate' : 'notify';
}

export function describeRule(rule: NwRuleRow): string {
  const fmt = (m: number) =>
    `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  return `${rule.room} ${fmt(rule.start_minute)}–${fmt(rule.end_minute)} → ${rule.action}`;
}

export interface FusionInput {
  role: NwRole;
  zPassive: number;
  zMotion: number;
  /** Slot is normally empty. */
  dead: boolean;
  /** Device is still learning (fewer than 3 nights). */
  coldStart: boolean;
  /**
   * Instant mode: scored against this session's background-noise scan. Any hit is a
   * "Was this you?" notify; no slots, escalation or arrival context.
   */
  instant?: boolean;
  /** A matching hard rule, if any. */
  rule: NwRuleRow | null;
  /** Other devices with a hit within AGREEMENT_WINDOW_MS. */
  agreeing: string[];
  /** Inside an arrival or coming-home-late window. */
  arrivalWindow: boolean;
  /**
   * This is the entrance device, or an entrance device hit in the previous 60 s (inside
   * an arrival window: any time since the window opened).
   */
  entranceFirst: boolean;
  /** At least one entrance device is registered. */
  hasEntranceDevice: boolean;
}

export interface FusionResult {
  rawTier: NwTier;
  tier: NwTier;
  escalates: boolean;
  reason: string;
  context: string | null;
  rule: string | null;
}

/**
 * Decides whether a second is an event and at what tier.
 *
 * - sound only in a busy slot → log
 * - sound in a dead slot → notify
 * - motion in a dead slot → notify
 * - sound + motion in a dead slot, or 2+ devices agreeing in a dead slot → notify,
 *   escalating after 5 minutes without an answer
 * - a matching hard rule → at least the rule's action (never suppressed)
 * Context then moves the tier: arrival window + entrance first → one tier down;
 * interior activity without entrance activity first → one tier up.
 */
export function fuse(input: FusionInput): FusionResult | null {
  const sound = input.zPassive >= Z_THRESHOLD;
  const motion = input.zMotion >= Z_THRESHOLD;
  const ruleActive =
    input.rule !== null && Math.max(input.zPassive, input.zMotion) >= RULE_Z_THRESHOLD;
  if (!sound && !motion && !ruleActive) return null;

  if (input.instant) return fuseInstant(input, sound, motion, ruleActive);

  const reasons: string[] = [];
  let tier: NwTier = 'log';
  let escalates = false;

  if (input.coldStart) {
    reasons.push('learning: hard rules only');
  } else if (sound || motion) {
    if (input.dead && sound && motion) {
      tier = 'notify';
      escalates = true;
      reasons.push('sound + motion in a normally empty hour');
    } else if (input.dead && input.agreeing.length > 0) {
      tier = 'notify';
      escalates = true;
      reasons.push(`${input.agreeing.length + 1} sensors agreed within 10 s`);
    } else if (input.dead && sound) {
      tier = 'notify';
      reasons.push('sound in a normally empty hour');
    } else if (input.dead && motion) {
      tier = 'notify';
      reasons.push('motion in a normally empty hour');
    } else {
      reasons.push(motion ? 'activity in a busy hour' : 'sound in a busy hour');
    }
  }

  const rawTier = tier;
  let context: string | null = null;

  if (input.arrivalWindow && input.entranceFirst) {
    tier = shift(tier, -1);
    context = CONTEXT_DOWNGRADE;
  } else if (
    input.role === 'interior' &&
    input.hasEntranceDevice &&
    !input.entranceFirst &&
    (input.dead || ruleActive)
  ) {
    tier = shift(tier, 1);
    context = CONTEXT_UPGRADE;
  }

  let ruleText: string | null = null;
  if (ruleActive && input.rule) {
    const floor = ruleAction(input.rule);
    ruleText = describeRule(input.rule);
    reasons.push(`hard rule: ${ruleText}`);
    tier = maxTier(tier, floor);
    escalates = true;
  }

  return {
    rawTier:
      ruleActive && input.rule ? maxTier(rawTier, ruleAction(input.rule)) : rawTier,
    tier,
    escalates: escalates && tier === 'notify',
    reason: reasons.join('; '),
    context,
    rule: ruleText,
  };
}

function fuseInstant(
  input: FusionInput,
  sound: boolean,
  motion: boolean,
  ruleActive: boolean
): FusionResult {
  const reasons: string[] = [];
  if (sound && motion) reasons.push('sound + motion above the background noise');
  else if (motion) reasons.push('motion above the background noise');
  else if (sound) reasons.push('sound above the background noise');
  if (input.agreeing.length > 0) {
    reasons.push(`${input.agreeing.length + 1} sensors heard it within 10 s`);
  }
  let tier: NwTier = 'notify';
  let ruleText: string | null = null;
  if (ruleActive && input.rule) {
    ruleText = describeRule(input.rule);
    reasons.push(`hard rule: ${ruleText}`);
    tier = maxTier(tier, ruleAction(input.rule));
  }
  return {
    rawTier: tier,
    tier,
    escalates: false,
    reason: reasons.join('; '),
    context: null,
    rule: ruleText,
  };
}
