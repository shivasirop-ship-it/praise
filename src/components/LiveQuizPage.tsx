import { FormEvent, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { KeyRound, Lock, Play, Presentation, Radio, ShieldCheck, Users, X } from 'lucide-react';
import { LiveQuizConfig, LiveQuizShow } from '../types';
import { liveQuizAudio } from '../utils/liveQuizAudio';
import { LiveQuizStage } from './LiveQuizStage';

interface LiveQuizPageProps {
  quizzes: LiveQuizShow[];
  config: LiveQuizConfig;
  unlocked: boolean;
  onUnlock: () => void;
  onLock: () => void;
  onLaunchQuiz: (quizId: string) => void;
  onOpenAudienceWatch?: (code?: string) => void;
}

export function LiveQuizPage({
  quizzes,
  config,
  unlocked,
  onUnlock,
  onLock,
  onLaunchQuiz,
  onOpenAudienceWatch,
}: LiveQuizPageProps) {
  const [gateTab, setGateTab] = useState<'host' | 'audience'>('host');
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);
  const [audienceCodeInput, setAudienceCodeInput] = useState('');
  const [audienceCodeError, setAudienceCodeError] = useState<string | null>(null);
  const [activeShowId, setActiveShowId] = useState<string | null>(null);
  const [pendingQuizId, setPendingQuizId] = useState<string | null>(null);
  const [quizPinInput, setQuizPinInput] = useState('');
  const [quizPinError, setQuizPinError] = useState(false);

  const activeShow = quizzes.find((q) => q.id === activeShowId) || null;
  const pendingQuiz = quizzes.find((q) => q.id === pendingQuizId) || null;

  const handlePinSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === config.accessPin.trim()) {
      setPinError(false);
      setPinInput('');
      onUnlock();
    } else {
      setPinError(true);
      window.setTimeout(() => setPinError(false), 600);
    }
  };

  const handleAudienceSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = audienceCodeInput.trim().replace(/\D/g, '');
    if (clean.length !== 6) {
      setAudienceCodeError('Please enter a valid 6-digit party code');
      window.setTimeout(() => setAudienceCodeError(null), 1600);
      return;
    }
    onOpenAudienceWatch?.(clean);
  };

  const handleOpenQuizShow = (quiz: LiveQuizShow) => {
    liveQuizAudio.warmUp();
    onLaunchQuiz(quiz.id);
    setActiveShowId(quiz.id);
  };

  const handleQuizPinSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!pendingQuiz) return;
    const expectedPin = (pendingQuiz.launchPin || '1111').trim();
    if (quizPinInput.trim() === expectedPin) {
      const target = pendingQuiz;
      setQuizPinError(false);
      setQuizPinInput('');
      setPendingQuizId(null);
      handleOpenQuizShow(target);
    } else {
      setQuizPinError(true);
      window.setTimeout(() => setQuizPinError(false), 600);
    }
  };

  if (activeShow) {
    return (
      <LiveQuizStage
        quiz={activeShow}
        config={config}
        onExit={() => setActiveShowId(null)}
      />
    );
  }

  if (!unlocked) {
    return (
      <div className="flex min-h-[75vh] items-center justify-center bg-[#08080a] px-5 py-14 text-[#f5f2eb]">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{
            opacity: 1,
            y: 0,
            x: pinError || audienceCodeError ? [-8, 8, -6, 6, 0] : 0,
          }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-md rounded-2xl border border-[#d4af37]/35 bg-[#0e0f14] p-8 text-center shadow-2xl"
        >
          {/* Gate Selector Tabs */}
          <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-black/60 p-1 font-mono text-xs font-bold">
            <button
              type="button"
              onClick={() => setGateTab('host')}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 transition-all cursor-pointer ${
                gateTab === 'host'
                  ? 'bg-gradient-to-r from-[#d4af37] to-[#f8e6a0] text-black shadow-md'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Host Arena</span>
            </button>
            <button
              type="button"
              onClick={() => setGateTab('audience')}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 transition-all cursor-pointer ${
                gateTab === 'audience'
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-400 text-black shadow-md'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Audience Live</span>
            </button>
          </div>

          {gateTab === 'host' ? (
            /* HOST GATE */
            <>
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#d4af37]/40 bg-[#d4af37]/10 text-[#f8e6a0]">
                <Lock className="h-6 w-6" />
              </div>
              <p className="mt-5 font-mono text-xs tracking-[0.24em] text-[#d4af37] uppercase">
                Arena Gate · Host Access
              </p>
              <h1 className="mt-1.5 font-display text-3xl font-bold text-[#f8f5ec]">
                Live Quiz Arena
              </h1>
              <p className="mt-2 text-sm text-neutral-400">
                Enter the Arena Entry PIN to manage quizzes and host live shows.
              </p>

              <form onSubmit={handlePinSubmit} className="mt-6 space-y-4">
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#d4af37]" />
                  <input
                    type="password"
                    inputMode="numeric"
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="Enter Arena PIN"
                    autoFocus
                    className="w-full rounded-xl border border-[#d4af37]/30 bg-black/70 py-3 pl-10 pr-4 text-center font-mono text-lg tracking-[0.35em] text-white outline-none focus:border-[#f8e6a0]"
                  />
                </div>

                {pinError && (
                  <p className="font-mono text-xs font-semibold text-rose-400">
                    Incorrect Arena PIN. Ask the Quizmaster for the entry PIN.
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f8e6a0] py-3 text-sm font-extrabold text-black transition-all hover:brightness-105 cursor-pointer"
                >
                  Enter Live Arena Lobby
                </button>
              </form>
            </>
          ) : (
            /* AUDIENCE SPECTATOR GATE */
            <>
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-400/40 bg-emerald-500/10 text-emerald-300">
                <Users className="h-6 w-6" />
              </div>
              <p className="mt-5 font-mono text-xs tracking-[0.24em] text-emerald-400 uppercase">
                Spectator Portal · Read-Only
              </p>
              <h1 className="mt-1.5 font-display text-3xl font-bold text-[#f8f5ec]">
                Watch Live Quiz
              </h1>
              <p className="mt-2 text-sm text-neutral-400">
                Enter the 6-digit party code provided by your host to spectate in real time.
              </p>

              <form onSubmit={handleAudienceSubmit} className="mt-6 space-y-4">
                <div className="relative">
                  <Radio className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-400" />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={audienceCodeInput}
                    onChange={(e) =>
                      setAudienceCodeInput(
                        e.target.value.replace(/\D/g, '').slice(0, 6)
                      )
                    }
                    placeholder="6-DIGIT CODE"
                    autoFocus
                    className="w-full rounded-xl border border-emerald-400/35 bg-black/70 py-3 pl-10 pr-4 text-center font-mono text-xl tracking-[0.4em] font-extrabold text-[#f8e6a0] outline-none focus:border-emerald-400"
                  />
                </div>

                {audienceCodeError && (
                  <p className="font-mono text-xs font-semibold text-rose-400">
                    {audienceCodeError}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 py-3 text-sm font-extrabold text-black transition-all hover:brightness-105 cursor-pointer"
                >
                  Watch Live Arena
                </button>
              </form>
            </>
          )}
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#08080a] px-5 py-12 text-[#f5f2eb] sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#d4af37]/25 pb-6">
          <div>
            <p className="font-mono text-xs tracking-[0.24em] text-[#d4af37] uppercase">
              Presentation Lobby · Quiz PIN Protected
            </p>
            <h1 className="mt-1.5 font-display text-4xl font-bold text-[#f8f5ec] sm:text-5xl">
              Prepared Live Quizzes
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenAudienceWatch?.()}
              title="Open Audience Spectator View to test party code"
              className="inline-flex items-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-2 text-xs font-bold text-[#f8e6a0] transition-colors hover:bg-amber-500/20 cursor-pointer"
            >
              <Radio className="h-3.5 w-3.5 text-emerald-400 animate-pulse" />
              <span>Audience View</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPendingQuizId(null);
                setQuizPinInput('');
                setActiveShowId(null);
                onLock();
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-neutral-300 transition-colors hover:border-[#d4af37]/50 hover:text-[#f8e6a0] cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Lock Arena</span>
            </button>
          </div>
        </div>

        {quizzes.length === 0 ? (
          <div className="mt-14 rounded-2xl border border-[#d4af37]/25 bg-[#0f1016] p-12 text-center">
            <Presentation className="mx-auto h-10 w-10 text-[#d4af37]/70" />
            <h2 className="mt-4 font-display text-2xl font-bold text-white">
              No Live Quizzes Yet
            </h2>
            <p className="mt-2 text-sm text-neutral-400">
              No live quiz shows have been prepared yet.
            </p>
          </div>
        ) : (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {quizzes.map((quiz, idx) => (
              <motion.button
                key={quiz.id}
                type="button"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: idx * 0.05 }}
                whileHover={{ y: -4 }}
                onClick={() => {
                  setPendingQuizId(quiz.id);
                  setQuizPinInput('');
                  setQuizPinError(false);
                }}
                className="group flex flex-col justify-between rounded-2xl border border-[#d4af37]/30 bg-[#0e0f14] p-6 text-left transition-all hover:border-[#f8e6a0] hover:shadow-[0_0_32px_rgba(212,175,55,0.16)] cursor-pointer"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-display text-2xl font-bold text-[#f8f5ec] transition-colors group-hover:text-[#f8e6a0] [text-wrap:balance]">
                      {quiz.name}
                    </h2>
                    <span
                      title="Requires Quiz Launch PIN"
                      className="mt-1 inline-flex shrink-0 items-center gap-1 rounded-md border border-[#d4af37]/35 bg-[#d4af37]/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#f5dc82]"
                    >
                      <Lock className="h-2.5 w-2.5" />
                      <span>PIN</span>
                    </span>
                  </div>

                  <div className="mt-4 border-t border-white/10 pt-4">
                    <p className="font-mono text-[11px] tracking-wider text-neutral-400 uppercase">
                      Rounds ({quiz.rounds.length})
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-neutral-200">
                      {quiz.rounds.length > 0
                        ? quiz.rounds.map((r) => r.name).join(' · ')
                        : 'No rounds added'}
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 font-mono text-xs">
                  <span className="text-neutral-400 tabular-nums">
                    Used {quiz.usedCount}{' '}
                    {quiz.usedCount === 1 ? 'time' : 'times'}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#f8e6a0] group-hover:translate-x-0.5 transition-transform">
                    <Play className="h-3.5 w-3.5 fill-[#f8e6a0]" />
                    <span>Enter Quiz PIN</span>
                  </span>
                </div>
              </motion.button>
            ))}
          </div>
        )}
      </div>

      {/* Step 2 Modal: Specific Quiz Launch PIN */}
      <AnimatePresence>
        {pendingQuiz && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{
                opacity: 1,
                scale: 1,
                y: 0,
                x: quizPinError ? [-8, 8, -6, 6, 0] : 0,
              }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: quizPinError ? 0.35 : 0.24 }}
              className="relative w-full max-w-md rounded-2xl border border-[#d4af37]/45 bg-[#0e0f14] p-7 text-center shadow-2xl"
            >
              <button
                type="button"
                onClick={() => {
                  setPendingQuizId(null);
                  setQuizPinInput('');
                  setQuizPinError(false);
                }}
                aria-label="Cancel Quiz Launch"
                className="absolute right-4 top-4 rounded-lg p-1.5 text-neutral-400 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#d4af37]/45 bg-[#d4af37]/12 text-[#f8e6a0]">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <p className="mt-4 font-mono text-[11px] tracking-[0.22em] text-[#d4af37] uppercase">
                Quiz Gate · Step 2 of 2
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#f8f5ec] [text-wrap:balance]">
                {pendingQuiz.name}
              </h2>
              <p className="mt-2 text-xs text-neutral-400">
                Enter this specific quiz&apos;s Launch PIN to open the live presentation deck.
              </p>

              <form onSubmit={handleQuizPinSubmit} className="mt-5 space-y-3.5">
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#d4af37]" />
                  <input
                    type="password"
                    inputMode="numeric"
                    value={quizPinInput}
                    onChange={(e) => setQuizPinInput(e.target.value)}
                    placeholder="Enter Quiz Launch PIN"
                    autoFocus
                    className="w-full rounded-xl border border-[#d4af37]/35 bg-black/70 py-3 pl-10 pr-4 text-center font-mono text-lg tracking-[0.35em] text-white outline-none focus:border-[#f8e6a0]"
                  />
                </div>

                {quizPinError && (
                  <p className="font-mono text-xs font-semibold text-rose-400">
                    Incorrect Launch PIN for this quiz.
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f8e6a0] py-3 text-sm font-extrabold text-black transition-all hover:brightness-105 cursor-pointer"
                >
                  Unlock &amp; Launch Quiz
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
