import { supabase } from '../lib/supabase';
import { LiveQuizProjectorSnapshot } from './liveQuizProjector';

export const ACTIVE_LIVE_SESSION_KEY = 'dqr_active_live_session';
export const LIVE_PARTY_SNAPSHOT_KEY = 'dqr_live_party_snapshot';
export const PARTY_HEARTBEAT_TIMEOUT_MS = 50_000; // 50 seconds

export interface LivePartySession {
  partyCode: string;
  quizId: string;
  quizName: string;
  hostStartedAt: number;
  lastHeartbeat: number;
  active: boolean;
  audienceCount?: number;
  endedAt?: number;
}

/**
 * Strips all hidden answers, correct option indices, and private host information
 * from the snapshot before broadcasting to audience members over the network.
 */
export function getSanitizedAudienceSnapshot(
  snapshot: LiveQuizProjectorSnapshot
): LiveQuizProjectorSnapshot {
  const isRevealed = Boolean(snapshot.answerRevealed);

  return {
    ...snapshot,
    activeQuestion: snapshot.activeQuestion
      ? {
          ...snapshot.activeQuestion,
          // Hide answer until host reveals it on stage
          answer: isRevealed ? snapshot.activeQuestion.answer : '',
          // Hide correctOptionIndex for MCQ until officially revealed
          correctOptionIndex: isRevealed
            ? snapshot.activeQuestion.correctOptionIndex
            : undefined,
          // Only show hints that have been revealed so far
          hints: snapshot.activeQuestion.hints
            ? snapshot.activeQuestion.hints.slice(
                0,
                Math.max(1, snapshot.revealedHintCount || 1)
              )
            : undefined,
        }
      : null,
    tieBreaker: snapshot.tieBreaker
      ? {
          ...snapshot.tieBreaker,
          answer: snapshot.tieBreaker.answerRevealed
            ? snapshot.tieBreaker.answer
            : undefined,
        }
      : null,
  };
}

/**
 * Publishes or updates the active live party session in dqr_app_store.
 */
export async function publishLivePartySession(
  session: LivePartySession
): Promise<boolean> {
  try {
    const { error } = await supabase.from('dqr_app_store').upsert({
      store_key: ACTIVE_LIVE_SESSION_KEY,
      payload: session,
      updated_at: new Date().toISOString(),
    });
    return !error;
  } catch {
    return false;
  }
}

/**
 * Publishes the latest sanitized snapshot to dqr_app_store for instant audience loading.
 */
export async function publishLivePartySnapshot(
  sanitizedSnapshot: LiveQuizProjectorSnapshot
): Promise<boolean> {
  try {
    const { error } = await supabase.from('dqr_app_store').upsert({
      store_key: LIVE_PARTY_SNAPSHOT_KEY,
      payload: sanitizedSnapshot,
      updated_at: new Date().toISOString(),
    });
    return !error;
  } catch {
    return false;
  }
}

/**
 * Fetches the active live party session from dqr_app_store.
 */
export async function fetchLivePartySession(): Promise<LivePartySession | null> {
  try {
    const { data, error } = await supabase
      .from('dqr_app_store')
      .select('payload')
      .eq('store_key', ACTIVE_LIVE_SESSION_KEY)
      .maybeSingle();

    if (error || !data?.payload) return null;
    return data.payload as LivePartySession;
  } catch {
    return null;
  }
}

/**
 * Fetches the latest published sanitized snapshot from dqr_app_store.
 */
export async function fetchLivePartySnapshot(): Promise<LiveQuizProjectorSnapshot | null> {
  try {
    const { data, error } = await supabase
      .from('dqr_app_store')
      .select('payload')
      .eq('store_key', LIVE_PARTY_SNAPSHOT_KEY)
      .maybeSingle();

    if (error || !data?.payload) return null;
    return data.payload as LiveQuizProjectorSnapshot;
  } catch {
    return null;
  }
}

/**
 * Validates whether the 6-digit party code entered by an audience member matches an active session.
 */
export async function validatePartyCode(
  enteredCode: string
): Promise<{
  valid: boolean;
  error?: string;
  session?: LivePartySession;
  initialSnapshot?: LiveQuizProjectorSnapshot | null;
}> {
  const clean = enteredCode.replace(/\s+/g, '').trim();
  if (!/^\d{6}$/.test(clean)) {
    return {
      valid: false,
      error: 'Party code must be a 6-digit number (e.g. 749102).',
    };
  }

  const session = await fetchLivePartySession();
  if (!session) {
    return {
      valid: false,
      error: 'No live quiz session is currently running. Please ask the host to start the show.',
    };
  }

  if (session.partyCode.trim() !== clean) {
    return {
      valid: false,
      error: `Invalid Party Code "${clean}". Please verify the 6-digit code shown on the host's screen.`,
    };
  }

  if (!session.active) {
    return {
      valid: false,
      error: 'This live session has already ended.',
    };
  }

  const now = Date.now();
  if (now - (session.lastHeartbeat || 0) > PARTY_HEARTBEAT_TIMEOUT_MS) {
    return {
      valid: false,
      error: 'This live session has expired or the host has disconnected.',
    };
  }

  const initialSnapshot = await fetchLivePartySnapshot();

  return {
    valid: true,
    session,
    initialSnapshot,
  };
}

/**
 * Marks the live party session as ended and expired.
 */
export async function endLivePartySession(partyCode: string): Promise<boolean> {
  try {
    const { error } = await supabase.from('dqr_app_store').upsert({
      store_key: ACTIVE_LIVE_SESSION_KEY,
      payload: {
        partyCode,
        active: false,
        endedAt: Date.now(),
        lastHeartbeat: 0,
      },
      updated_at: new Date().toISOString(),
    });
    return !error;
  } catch {
    return false;
  }
}
