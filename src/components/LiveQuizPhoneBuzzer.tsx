import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Lock, Radio, RefreshCw, ShieldAlert, Zap } from 'lucide-react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { liveQuizAudio } from '../utils/liveQuizAudio';

export interface LiveBuzzerRoomState {
  quizName: string;
  roundName: string;
  roundActive: boolean;
  buzzerOpen: boolean;
  teams: { id: string; name: string }[];
  winnerTeamId: string | null;
  winnerTeamName: string | null;
  lockedOutTeamIds: string[];
  questionLabel?: string;
}

export function LiveQuizPhoneBuzzer({ roomCode }: { roomCode: string }) {
  const cleanCode = roomCode.trim().toUpperCase();
  const [clientId] = useState(() => {
    const key = `dqr_buzzer_client_${cleanCode}`;
    const existing = sessionStorage.getItem(key);
    if (existing) return existing;
    const next = `mob-${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(key, next);
    return next;
  });

  const [selectedTeamId, setSelectedTeamId] = useState<string>(() => {
    return sessionStorage.getItem(`dqr_buzzer_team_${cleanCode}`) || '';
  });
  const [roomState, setRoomState] = useState<LiveBuzzerRoomState | null>(null);
  const [connected, setConnected] = useState(false);
  const [justPressedAt, setJustPressedAt] = useState<number | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    if (!cleanCode) return;

    const channel = supabase.channel(`live-buzzer-${cleanCode}`, {
      config: {
        broadcast: { self: false },
        presence: { key: clientId },
      },
    });

    channel
      .on('broadcast', { event: 'buzzer:state' }, ({ payload }) => {
        if (payload) {
          setRoomState(payload as LiveBuzzerRoomState);
        }
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          setConnected(true);
          const teamName =
            roomState?.teams.find((t) => t.id === selectedTeamId)?.name || '';
          await channel.track({
            clientId,
            teamId: selectedTeamId || null,
            teamName,
            joinedAt: Date.now(),
          });
          await channel.send({
            type: 'broadcast',
            event: 'buzzer:hello',
            payload: { clientId, teamId: selectedTeamId || null },
          });
        } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
          setConnected(false);
        }
      });

    channelRef.current = channel;
    return () => {
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleanCode, clientId]);

  const handleSelectTeam = async (teamId: string, teamName: string) => {
    setSelectedTeamId(teamId);
    sessionStorage.setItem(`dqr_buzzer_team_${cleanCode}`, teamId);
    if (channelRef.current) {
      await channelRef.current.track({
        clientId,
        teamId,
        teamName,
        joinedAt: Date.now(),
      });
      await channelRef.current.send({
        type: 'broadcast',
        event: 'buzzer:claim',
        payload: { clientId, teamId, teamName },
      });
    }
  };

  const selectedTeam =
    roomState?.teams.find((t) => t.id === selectedTeamId) || null;
  const isLockedOut = Boolean(
    selectedTeamId && roomState?.lockedOutTeamIds.includes(selectedTeamId)
  );
  const isWinner = Boolean(
    selectedTeamId && roomState?.winnerTeamId === selectedTeamId
  );
  const someoneElseWon = Boolean(
    roomState?.winnerTeamId && roomState.winnerTeamId !== selectedTeamId
  );
  const canBuzz = Boolean(
    connected &&
      selectedTeam &&
      roomState?.buzzerOpen &&
      !isLockedOut &&
      !roomState?.winnerTeamId
  );

  const handleBuzzTap = async () => {
    if (!canBuzz || !selectedTeam || !channelRef.current) return;
    liveQuizAudio.warmUp();
    liveQuizAudio.playBuzzerSfx();
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.([45, 25, 65]);
    }
    const pressedAt = Date.now();
    setJustPressedAt(pressedAt);
    await channelRef.current.send({
      type: 'broadcast',
      event: 'buzzer:press',
      payload: {
        pressId: `${clientId}-${pressedAt}`,
        clientId,
        teamId: selectedTeam.id,
        teamName: selectedTeam.name,
        pressedAt,
      },
    });
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-between bg-[#07080e] px-5 py-7 text-[#f8f5ec] select-none">
      {/* Top Status Bar */}
      <div className="flex w-full max-w-md items-center justify-between rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
        <div>
          <p className="font-mono text-[10px] tracking-[0.22em] text-[#d4af37] uppercase">
            Room {cleanCode}
          </p>
          <p className="font-display text-base font-bold text-white truncate max-w-[200px]">
            {roomState?.quizName || 'DQR Live Quiz Buzzer'}
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-bold ${
            connected
              ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
              : 'border-amber-400/45 bg-amber-500/15 text-amber-200'
          }`}
        >
          <Radio className={`h-3 w-3 ${connected ? 'animate-pulse' : ''}`} />
          <span>{connected ? 'LIVE' : 'CONNECTING'}</span>
        </span>
      </div>

      {/* Center Stage: Wait / Team Picker / Giant Buzzer Dome */}
      <div className="my-6 flex w-full max-w-md flex-1 flex-col items-center justify-center text-center">
        {!roomState ? (
          <div className="space-y-4 rounded-3xl border border-white/10 bg-white/[0.03] p-8">
            <RefreshCw className="mx-auto h-10 w-10 animate-spin text-[#d4af37]" />
            <h1 className="font-display text-2xl font-bold text-white">
              Syncing with Host Stage...
            </h1>
            <p className="text-sm text-neutral-400">
              Keep this screen open. Once the quiz host configures teams on the main screen, your team buttons will appear automatically.
            </p>
          </div>
        ) : !selectedTeam ? (
          <div className="w-full space-y-5">
            <div>
              <p className="font-mono text-xs tracking-[0.22em] text-[#d4af37] uppercase">
                Step 1 · Claim Your Device
              </p>
              <h1 className="mt-1.5 font-display text-3xl font-extrabold text-white">
                Select Your Team
              </h1>
            </div>

            {roomState.teams.length === 0 ? (
              <p className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-sm text-neutral-400">
                Waiting for host to enter team names...
              </p>
            ) : (
              <div className="grid gap-3">
                {roomState.teams.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectTeam(t.id, t.name)}
                    className="flex items-center justify-between rounded-2xl border border-[#d4af37]/35 bg-[#121420] px-5 py-4 text-left transition-all active:scale-95 hover:border-[#f8e6a0] cursor-pointer"
                  >
                    <span className="font-display text-xl font-bold text-[#f8f5ec]">
                      {t.name}
                    </span>
                    <span className="rounded-lg bg-[#d4af37]/20 px-3 py-1 font-mono text-xs font-bold text-[#f8e6a0]">
                      JOIN
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="flex w-full flex-col items-center">
            <p className="font-mono text-xs tracking-[0.22em] text-neutral-400 uppercase">
              {roomState.roundName || 'Live Arena'}
            </p>
            <h2 className="mt-1 font-display text-3xl font-extrabold text-[#f8e6a0]">
              {selectedTeam.name}
            </h2>
            {roomState.questionLabel && (
              <p className="mt-1 font-mono text-xs text-sky-300">
                {roomState.questionLabel}
              </p>
            )}

            {/* Giant Tactile Buzzer Dome */}
            <div className="my-8 flex items-center justify-center">
              <motion.button
                type="button"
                disabled={!canBuzz}
                onClick={handleBuzzTap}
                whileTap={canBuzz ? { scale: 0.91 } : undefined}
                animate={
                  canBuzz
                    ? {
                        boxShadow: [
                          '0 0 36px rgba(239,68,68,0.45)',
                          '0 0 72px rgba(239,68,68,0.85)',
                          '0 0 36px rgba(239,68,68,0.45)',
                        ],
                      }
                    : {}
                }
                transition={{ duration: 1.4, repeat: Infinity }}
                className={`relative flex h-60 w-60 flex-col items-center justify-center rounded-full border-8 font-display transition-all ${
                  isWinner
                    ? 'border-emerald-300 bg-gradient-to-b from-emerald-400 to-emerald-700 text-black shadow-[0_0_80px_rgba(16,185,129,0.65)]'
                    : isLockedOut
                      ? 'border-rose-900 bg-rose-950/70 text-rose-300 opacity-75'
                      : someoneElseWon
                        ? 'border-amber-600/60 bg-amber-950/50 text-amber-200 opacity-70'
                        : canBuzz
                          ? 'border-rose-300 bg-gradient-to-b from-rose-500 via-red-600 to-rose-800 text-white cursor-pointer'
                          : 'border-white/15 bg-neutral-900 text-neutral-500 cursor-not-allowed'
                }`}
              >
                {isWinner ? (
                  <>
                    <Check className="h-14 w-14 stroke-[3]" />
                    <span className="mt-2 text-2xl font-black tracking-wide">
                      FIRST!
                    </span>
                  </>
                ) : isLockedOut ? (
                  <>
                    <ShieldAlert className="h-12 w-12" />
                    <span className="mt-2 text-lg font-extrabold uppercase">
                      Locked Out
                    </span>
                  </>
                ) : someoneElseWon ? (
                  <>
                    <Lock className="h-11 w-11" />
                    <span className="mt-2 px-4 text-sm font-bold uppercase">
                      {roomState.winnerTeamName} Buzzed!
                    </span>
                  </>
                ) : canBuzz ? (
                  <>
                    <Zap className="h-14 w-14 fill-white" />
                    <span className="mt-2 text-3xl font-black tracking-widest uppercase">
                      BUZZ!
                    </span>
                    <span className="mt-1 font-mono text-[10px] tracking-widest text-rose-100 uppercase">
                      Tap Instantly
                    </span>
                  </>
                ) : (
                  <>
                    <Lock className="h-10 w-10 opacity-50" />
                    <span className="mt-2 px-4 text-sm font-bold uppercase">
                      {justPressedAt ? 'Sent!' : 'Wait for Question'}
                    </span>
                  </>
                )}
              </motion.button>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedTeamId('');
                sessionStorage.removeItem(`dqr_buzzer_team_${cleanCode}`);
              }}
              className="font-mono text-xs text-neutral-500 underline hover:text-neutral-300 cursor-pointer"
            >
              Switch Team
            </button>
          </div>
        )}
      </div>

      <p className="font-mono text-[10px] tracking-widest text-neutral-600 uppercase">
        Synchronized Real-Time Buzzer Link
      </p>
    </div>
  );
}
