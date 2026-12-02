import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock,
  Edit3,
  Flame,
  History,
  Pause,
  Play,
  Plus,
  Sparkles,
  Square,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  ConnectDailyQuest,
  ConnectProgressionAudit,
  ConnectQuestDailyProgress,
  ConnectQuestStatus,
  DqrUser,
  SystemConfig,
} from '../../types';
import {
  addDaysToIso,
  computeQuestDailyTargetForDate,
  computeQuestMetrics,
  formatCountdownHms,
  formatShortDate,
} from '../../utils/connectHelpers';
import { getLocalDayKey } from '../../utils/yearEndHelpers';
import { parseQuestionsCount } from '../../utils/rivalHelpers';
import { ConnectAvatar } from './ConnectSharedUi';

interface ConnectDailyQuestViewProps {
  currentUser: DqrUser;
  users: DqrUser[];
  quests: ConnectDailyQuest[];
  questDailyProgress: ConnectQuestDailyProgress[];
  progressionAudit: ConnectProgressionAudit[];
  systemConfig: SystemConfig;
  defaultWindowHours: number;
  onCreateQuest: (
    payload: Omit<
      ConnectDailyQuest,
      | 'id'
      | 'currentDailyTarget'
      | 'totalCompleted'
      | 'status'
      | 'completedAt'
      | 'xpEarnedTotal'
      | 'dailyWindowStartedAt'
      | 'createdAt'
      | 'updatedAt'
    >
  ) => Promise<void>;
  onUpdateQuestStatus: (
    questId: string,
    status: ConnectQuestStatus
  ) => Promise<void>;
  onLogDailyCompletion: (
    questId: string,
    progressDate: string,
    completedCount: number,
    note: string
  ) => Promise<boolean>;
}

interface ChartPoint {
  label: string;
  value: number;
  secondary?: number;
  hint: string;
}

function MiniSvgBarChart({
  title,
  subtitle,
  points,
  barColor = '#3b82f6',
  maxOverride,
  unit = '',
}: {
  title: string;
  subtitle: string;
  points: ChartPoint[];
  barColor?: string;
  maxOverride?: number;
  unit?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal =
    maxOverride ??
    Math.max(1, ...points.map((p) => Math.max(p.value, p.secondary ?? 0)));

  return (
    <div className="rounded-2xl border border-slate-700/50 bg-[#101e38] p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-white">{title}</h4>
          <p className="text-[11px] text-slate-400">{subtitle}</p>
        </div>
        {hoveredIdx !== null && points[hoveredIdx] && (
          <span className="font-mono text-[11px] font-semibold tabular-nums text-blue-300">
            {points[hoveredIdx].hint}
          </span>
        )}
      </div>

      {points.length === 0 ? (
        <div className="mt-4 flex h-36 items-center justify-center rounded-xl border border-dashed border-slate-700/60 bg-[#0b162c]/50 text-xs text-slate-500">
          No logged records yet
        </div>
      ) : (
        <div className="mt-4">
          <svg viewBox="0 0 320 120" className="h-36 w-full overflow-visible">
            {[0.25, 0.5, 0.75, 1].map((frac) => (
              <line
                key={frac}
                x1={0}
                x2={320}
                y1={105 - frac * 90}
                y2={105 - frac * 90}
                stroke="rgba(148,163,184,0.12)"
                strokeDasharray="3 3"
              />
            ))}
            {points.map((pt, i) => {
              const slotW = 320 / Math.max(1, points.length);
              const barW = Math.min(26, Math.max(6, slotW * 0.58));
              const x = i * slotW + (slotW - barW) / 2;
              const h = Math.max(2, (pt.value / maxVal) * 90);
              const y = 105 - h;
              const secH =
                pt.secondary !== undefined
                  ? Math.max(2, (pt.secondary / maxVal) * 90)
                  : null;
              return (
                <g
                  key={pt.label + i}
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  {secH !== null && (
                    <rect
                      x={x - 2}
                      y={105 - secH}
                      width={barW + 4}
                      height={secH}
                      rx={3}
                      fill="rgba(148,163,184,0.18)"
                    />
                  )}
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={h}
                    rx={3}
                    fill={
                      hoveredIdx === i
                        ? '#60a5fa'
                        : pt.value >= 100 && unit === '%'
                          ? '#10b981'
                          : barColor
                    }
                  />
                  {(points.length <= 10 || i % Math.ceil(points.length / 6) === 0) && (
                    <text
                      x={x + barW / 2}
                      y={118}
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize="8"
                      fontFamily="monospace"
                    >
                      {pt.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
}

function MiniSvgAreaChart({
  title,
  subtitle,
  points,
  strokeColor = '#38bdf8',
  maxOverride,
}: {
  title: string;
  subtitle: string;
  points: ChartPoint[];
  strokeColor?: string;
  maxOverride?: number;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = maxOverride ?? Math.max(1, ...points.map((p) => p.value));

  const coords = points.map((pt, idx) => {
    const x =
      points.length === 1 ? 160 : (idx / Math.max(1, points.length - 1)) * 300 + 10;
    const y = 102 - (pt.value / maxVal) * 86;
    return { x, y, pt };
  });

  const polyline = coords.map((c) => `${c.x},${c.y}`).join(' ');
  const areaPath =
    coords.length > 0
      ? `M ${coords[0].x},102 ` +
        coords.map((c) => `L ${c.x},${c.y}`).join(' ') +
        ` L ${coords[coords.length - 1].x},102 Z`
      : '';

  return (
    <div className="rounded-2xl border border-slate-700/50 bg-[#101e38] p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-white">{title}</h4>
          <p className="text-[11px] text-slate-400">{subtitle}</p>
        </div>
        {hoveredIdx !== null && points[hoveredIdx] && (
          <span className="font-mono text-[11px] font-semibold tabular-nums text-cyan-300">
            {points[hoveredIdx].hint}
          </span>
        )}
      </div>

      {points.length === 0 ? (
        <div className="mt-4 flex h-36 items-center justify-center rounded-xl border border-dashed border-slate-700/60 bg-[#0b162c]/50 text-xs text-slate-500">
          No progression data logged yet
        </div>
      ) : (
        <div className="mt-4">
          <svg viewBox="0 0 320 120" className="h-36 w-full overflow-visible">
            {[0.25, 0.5, 0.75, 1].map((frac) => (
              <line
                key={frac}
                x1={0}
                x2={320}
                y1={102 - frac * 86}
                y2={102 - frac * 86}
                stroke="rgba(148,163,184,0.12)"
                strokeDasharray="3 3"
              />
            ))}
            <defs>
              <linearGradient id={`area-${title.replace(/\W/g, '')}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={strokeColor} stopOpacity="0.38" />
                <stop offset="100%" stopColor={strokeColor} stopOpacity="0.02" />
              </linearGradient>
            </defs>
            {coords.length > 1 && (
              <>
                <path
                  d={areaPath}
                  fill={`url(#area-${title.replace(/\W/g, '')})`}
                />
                <polyline
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={polyline}
                />
              </>
            )}
            {coords.map((c, idx) => (
              <g
                key={c.pt.label + idx}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={hoveredIdx === idx ? 5 : 3.2}
                  fill={strokeColor}
                  stroke="#081020"
                  strokeWidth="1.5"
                />
                {(coords.length <= 8 || idx === 0 || idx === coords.length - 1) && (
                  <text
                    x={c.x}
                    y={116}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="8"
                    fontFamily="monospace"
                  >
                    {c.pt.label}
                  </text>
                )}
              </g>
            ))}
          </svg>
        </div>
      )}
    </div>
  );
}

export function ConnectDailyQuestView({
  currentUser,
  users,
  quests,
  questDailyProgress,
  progressionAudit,
  systemConfig,
  defaultWindowHours,
  onCreateQuest,
  onUpdateQuestStatus,
  onLogDailyCompletion,
}: ConnectDailyQuestViewProps) {
  const isAdmin = currentUser.role === 'admin';
  const [now, setNow] = useState(() => Date.now());
  const members = useMemo(() => users.filter((u) => u.role === 'member'), [users]);

  const [selectedUserId, setSelectedUserId] = useState<string>(() =>
    isAdmin ? members[0]?.id || currentUser.id : currentUser.id
  );
  const [selectedQuestId, setSelectedQuestId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [celebrateQuest, setCelebrateQuest] = useState<ConnectDailyQuest | null>(
    null
  );

  // Admin Create Quest Form
  const todayKey = getLocalDayKey();
  const [formMemberId, setFormMemberId] = useState(
    () => members[0]?.id || currentUser.id
  );
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formStartingTarget, setFormStartingTarget] = useState(10);
  const [formDailyIncrement, setFormDailyIncrement] = useState<number>(() => {
    const firstId = members[0]?.id || currentUser.id;
    return systemConfig.dailyAutomation?.perUserRules?.[firstId]?.dailyQuestions ?? 1;
  });
  const [formOverallGoal, setFormOverallGoal] = useState(1000);
  const [formStartDate, setFormStartDate] = useState(todayKey);
  const [formEndDate, setFormEndDate] = useState(() => addDaysToIso(todayKey, 60));
  const [formError, setFormError] = useState('');

  // Admin Log Daily Completion Form
  const [logDate, setLogDate] = useState(todayKey);
  const [logCompleted, setLogCompleted] = useState(0);
  const [logNote, setLogNote] = useState('');

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Sync suggested increment when changing selected member in quest creator
  useEffect(() => {
    const rule = systemConfig.dailyAutomation?.perUserRules?.[formMemberId];
    if (rule) {
      setFormDailyIncrement(Math.max(0, rule.dailyQuestions || 0));
    }
  }, [formMemberId, systemConfig.dailyAutomation]);

  const visibleMemberId = isAdmin ? selectedUserId : currentUser.id;
  const inspectedUser =
    users.find((u) => u.id === visibleMemberId) || currentUser;

  const memberQuests = useMemo(
    () =>
      quests
        .filter((q) => q.userId === visibleMemberId && q.status !== 'terminated')
        .sort((a, b) => b.createdAt - a.createdAt),
    [quests, visibleMemberId]
  );

  const activeQuest = useMemo(() => {
    if (selectedQuestId) {
      const explicit = memberQuests.find((q) => q.id === selectedQuestId);
      if (explicit) return explicit;
    }
    return (
      memberQuests.find((q) => q.status === 'active') || memberQuests[0] || null
    );
  }, [memberQuests, selectedQuestId]);

  const metrics = useMemo(() => {
    if (!activeQuest) return null;
    return computeQuestMetrics(activeQuest, questDailyProgress, now);
  }, [activeQuest, questDailyProgress, now]);

  useEffect(() => {
    if (!activeQuest) return;
    const existingLog = questDailyProgress.find(
      (l) => l.questId === activeQuest.id && l.progressDate === logDate
    );
    setLogCompleted(existingLog ? existingLog.completedCount : 0);
  }, [activeQuest, logDate, questDailyProgress]);

  const existingRuleForFormMember =
    systemConfig.dailyAutomation?.perUserRules?.[formMemberId];

  const handleCreateQuestSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!formTitle.trim()) {
      setFormError('Enter a quest title.');
      return;
    }
    if (formOverallGoal < formStartingTarget) {
      setFormError('Overall goal should be at least equal to starting target.');
      return;
    }
    await onCreateQuest({
      userId: formMemberId,
      title: formTitle.trim(),
      description: formDescription.trim(),
      startingTarget: Math.max(1, formStartingTarget),
      dailyIncrement: Math.max(0, formDailyIncrement),
      overallGoal: Math.max(1, formOverallGoal),
      startDate: formStartDate,
      expectedEndDate: formEndDate,
      dailyWindowHours: defaultWindowHours || 25,
      createdBy: currentUser.id,
    });
    setSelectedUserId(formMemberId);
    setFormTitle('');
    setFormDescription('');
    setCreateOpen(false);
  };

  const handleLogSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeQuest) return;
    const completedNow = await onLogDailyCompletion(
      activeQuest.id,
      logDate,
      Math.max(0, logCompleted),
      logNote.trim()
    );
    setLogNote('');
    if (completedNow) {
      setCelebrateQuest({ ...activeQuest, status: 'completed' });
    }
  };

  // Build 6 Real DB-Backed Charts
  const chartsData = useMemo(() => {
    if (!activeQuest || !metrics) {
      return {
        dailyCompleted: [] as ChartPoint[],
        dailyTargets: [] as ChartPoint[],
        cumulativeCompleted: [] as ChartPoint[],
        overallProgression: [] as ChartPoint[],
        dailyCompletionPct: [] as ChartPoint[],
        streakHistory: [] as ChartPoint[],
      };
    }

    const logs = metrics.questLogs;
    let runningTotal = 0;

    const dailyCompleted: ChartPoint[] = [];
    const dailyTargets: ChartPoint[] = [];
    const cumulativeCompleted: ChartPoint[] = [];
    const overallProgression: ChartPoint[] = [];
    const dailyCompletionPct: ChartPoint[] = [];

    for (const log of logs) {
      const shortLbl = log.progressDate.slice(5);
      runningTotal += log.completedCount;
      const pctOverall = Math.min(
        100,
        Math.round((runningTotal / Math.max(1, activeQuest.overallGoal)) * 1000) /
          10
      );

      dailyCompleted.push({
        label: shortLbl,
        value: log.completedCount,
        secondary: log.targetCount,
        hint: `${shortLbl}: ${log.completedCount}/${log.targetCount} Qs`,
      });
      dailyTargets.push({
        label: shortLbl,
        value: log.targetCount,
        hint: `${shortLbl}: Target ${log.targetCount} Qs`,
      });
      cumulativeCompleted.push({
        label: shortLbl,
        value: runningTotal,
        hint: `${shortLbl}: ${runningTotal.toLocaleString()} cumulative Qs`,
      });
      overallProgression.push({
        label: shortLbl,
        value: pctOverall,
        hint: `${shortLbl}: ${pctOverall}% of ${activeQuest.overallGoal}`,
      });
      dailyCompletionPct.push({
        label: shortLbl,
        value: log.completionPctCapped,
        hint: `${shortLbl}: ${log.completionPctCapped}% (${log.completedCount} done)`,
      });
    }

    // Streak History derived from actual audit events + current user streak
    const streakEvents = progressionAudit
      .filter((a) => a.userId === inspectedUser.id && a.streakDelta > 0)
      .sort((a, b) => a.createdAt - b.createdAt);

    let cumulativeStreak = Math.max(
      0,
      inspectedUser.streak -
        streakEvents.reduce((acc, ev) => acc + ev.streakDelta, 0)
    );
    const streakHistory: ChartPoint[] = streakEvents.map((ev) => {
      cumulativeStreak += ev.streakDelta;
      const lbl = new Date(ev.createdAt).toISOString().slice(5, 10);
      return {
        label: lbl,
        value: cumulativeStreak,
        hint: `${lbl}: ${cumulativeStreak}d (+${ev.streakDelta})`,
      };
    });

    if (streakHistory.length === 0 && logs.length > 0) {
      logs.forEach((log, idx) => {
        const val = Math.max(0, inspectedUser.streak - (logs.length - 1 - idx));
        streakHistory.push({
          label: log.progressDate.slice(5),
          value: val,
          hint: `${log.progressDate.slice(5)}: ${val}d streak`,
        });
      });
    }

    return {
      dailyCompleted,
      dailyTargets,
      cumulativeCompleted,
      overallProgression,
      dailyCompletionPct,
      streakHistory,
    };
  }, [activeQuest, metrics, progressionAudit, inspectedUser]);

  const userAuditLogs = useMemo(
    () =>
      progressionAudit
        .filter((a) =>
          activeQuest
            ? a.questId === activeQuest.id || a.userId === inspectedUser.id
            : a.userId === inspectedUser.id
        )
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 20),
    [progressionAudit, activeQuest, inspectedUser.id]
  );

  const ringRadius = 56;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = metrics
    ? ringCircumference - (metrics.overallPct / 100) * ringCircumference
    : ringCircumference;

  return (
    <div className="space-y-6">
      {/* Header & Member Switcher (for Admin) */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-700/50 bg-[#101e38] p-5">
        <div>
          <p className="font-mono text-[11px] font-semibold tracking-[0.2em] text-blue-400 uppercase">
            Long-Term Progression System
          </p>
          <h2 className="mt-1 text-xl font-bold text-white sm:text-2xl">
            Individual Daily Quest
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Powered by DQR&apos;s existing AI Studio daily progression configuration · {defaultWindowHours}-hour daily completion window.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <>
              <select
                value={selectedUserId}
                onChange={(e) => {
                  setSelectedUserId(e.target.value);
                  setSelectedQuestId(null);
                }}
                className="rounded-xl border border-slate-700 bg-[#081020] px-3.5 py-2 text-xs font-semibold text-white focus:border-blue-500 focus:outline-none"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} (@{m.username})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setCreateOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-500 cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>{createOpen ? 'Close Quest Form' : 'New Member Quest'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* ADMIN QUEST CREATOR */}
      {isAdmin && createOpen && (
        <form
          onSubmit={handleCreateQuestSubmit}
          className="rounded-2xl border border-blue-500/30 bg-[#0e1b35] p-5 space-y-4"
        >
          <div className="border-b border-slate-700/50 pb-3">
            <h3 className="text-base font-bold text-white">
              Configure Personalized Quest
            </h3>
            <p className="text-xs text-slate-400">
              Daily increment defaults directly to this member&apos;s existing AI Studio <span className="font-mono text-blue-300">dailyAutomation.perUserRules</span> setting (+{existingRuleForFormMember?.dailyQuestions ?? 0} Qs/day) without altering existing DQR config.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block text-xs font-semibold text-slate-300">
              Target Member
              <select
                value={formMemberId}
                onChange={(e) => setFormMemberId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#081020] px-3 py-2 text-sm text-white"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} (@{m.username})
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-semibold text-slate-300 sm:col-span-2">
              Quest Title
              <input
                type="text"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="e.g., Road to 1,000 Questions — District Prep"
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#081020] px-3 py-2 text-sm text-white placeholder-slate-500"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-300">
              Starting Daily Target
              <input
                type="number"
                min={1}
                value={formStartingTarget}
                onChange={(e) =>
                  setFormStartingTarget(Math.max(1, Number(e.target.value) || 1))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#081020] px-3 py-2 font-mono text-sm text-white"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-300">
              Daily Increment (AI Studio Rule)
              <input
                type="number"
                min={0}
                value={formDailyIncrement}
                onChange={(e) =>
                  setFormDailyIncrement(Math.max(0, Number(e.target.value) || 0))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#081020] px-3 py-2 font-mono text-sm text-blue-300"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-300">
              Overall Question Goal
              <input
                type="number"
                min={10}
                value={formOverallGoal}
                onChange={(e) =>
                  setFormOverallGoal(Math.max(10, Number(e.target.value) || 10))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#081020] px-3 py-2 font-mono text-sm text-emerald-300"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-300">
              Start Date
              <input
                type="date"
                value={formStartDate}
                onChange={(e) => setFormStartDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#081020] px-3 py-2 font-mono text-sm text-white"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-300">
              Expected End Date
              <input
                type="date"
                value={formEndDate}
                onChange={(e) => setFormEndDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#081020] px-3 py-2 font-mono text-sm text-white"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-300 sm:col-span-2 lg:col-span-1">
              Optional Description
              <input
                type="text"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Focus subjects or milestone reward note..."
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#081020] px-3 py-2 text-sm text-white"
              />
            </label>
          </div>

          {formError && (
            <p className="text-xs text-rose-300">{formError}</p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-500 cursor-pointer"
            >
              <Target className="h-4 w-4" />
              <span>Activate Daily Quest</span>
            </button>
          </div>
        </form>
      )}

      {/* QUEST SELECTOR (Preserves Completed History) */}
      {memberQuests.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          {memberQuests.map((q) => (
            <button
              key={q.id}
              type="button"
              onClick={() => setSelectedQuestId(q.id)}
              className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeQuest?.id === q.id
                  ? 'border-blue-500 bg-blue-600/20 text-white'
                  : 'border-slate-700/60 bg-[#0d1931] text-slate-400 hover:text-white'
              }`}
            >
              {q.title} · <span className="uppercase">{q.status}</span>
            </button>
          ))}
        </div>
      )}

      {!activeQuest || !metrics ? (
        <div className="rounded-2xl border border-dashed border-slate-700/70 bg-[#0d1931]/60 p-10 text-center">
          <Target className="mx-auto h-10 w-10 text-slate-500" />
          <p className="mt-2 text-base font-bold text-white">
            No Daily Quest Configured for {inspectedUser.fullName}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {isAdmin
              ? 'Click "New Member Quest" above to launch an individualized progression challenge.'
              : 'Once Admin assigns your personalized quest, your daily targets and charts will appear here.'}
          </p>
        </div>
      ) : (
        <>
          {/* HERO QUEST PROGRESS DASHBOARD */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left: Large Circular Gauge + Linear Progress + Admin Controls */}
            <div className="rounded-2xl border border-blue-500/20 bg-gradient-to-br from-[#0e1d3a] via-[#101e38] to-[#0b152a] p-6 lg:col-span-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <ConnectAvatar user={inspectedUser} size="md" />
                  <div className="min-w-0">
                    <h3 className="truncate text-lg font-bold text-white">
                      {activeQuest.title}
                    </h3>
                    <p className="font-mono text-xs text-slate-400">
                      {inspectedUser.fullName} · Status:{' '}
                      <span
                        className={`font-bold uppercase ${
                          activeQuest.status === 'completed'
                            ? 'text-emerald-400'
                            : activeQuest.status === 'paused'
                              ? 'text-amber-300'
                              : activeQuest.status === 'terminated'
                                ? 'text-rose-400'
                                : 'text-blue-400'
                        }`}
                      >
                        {activeQuest.status}
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              {activeQuest.description && (
                <p className="mt-3 text-xs leading-relaxed text-slate-300">
                  {activeQuest.description}
                </p>
              )}

              <div className="mt-6 flex flex-col items-center gap-5 sm:flex-row">
                <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
                  <svg className="h-36 w-36 -rotate-90" viewBox="0 0 140 140">
                    <circle
                      cx="70"
                      cy="70"
                      r={ringRadius}
                      fill="none"
                      stroke="rgba(51,65,85,0.55)"
                      strokeWidth="12"
                    />
                    <circle
                      cx="70"
                      cy="70"
                      r={ringRadius}
                      fill="none"
                      stroke="url(#questCircleGrad)"
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                    />
                    <defs>
                      <linearGradient id="questCircleGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#2563eb" />
                        <stop offset="100%" stopColor="#38bdf8" />
                      </linearGradient>
                    </defs>
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono text-2xl font-bold tabular-nums text-white">
                      {metrics.overallPct}%
                    </span>
                    <span className="text-[11px] text-slate-400">Overall</span>
                  </div>
                </div>

                <div className="w-full flex-1 space-y-3">
                  <div>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-400">Overall Goal Progress</span>
                      <span className="font-mono font-bold tabular-nums text-white">
                        {metrics.totalCompleted.toLocaleString()} /{' '}
                        {activeQuest.overallGoal.toLocaleString()}
                      </span>
                    </div>
                    <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        style={{ width: `${metrics.overallPct}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-blue-600 via-blue-500 to-cyan-400 transition-all duration-300"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-400">
                        Today&apos;s Completion (capped 100%)
                      </span>
                      <span className="font-mono font-bold tabular-nums text-emerald-400">
                        {metrics.dailyPctCapped}% ({metrics.todayCompleted}/
                        {metrics.currentDailyTarget})
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        style={{ width: `${metrics.dailyPctCapped}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-300"
                      />
                    </div>
                    {metrics.todayExceededBonus > 0 && (
                      <p className="mt-1 font-mono text-[11px] text-emerald-300">
                        +{metrics.todayExceededBonus} bonus questions beyond daily target preserved
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Admin Quest Lifecycle Controls */}
              {isAdmin && activeQuest.status !== 'completed' && (
                <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-700/50 pt-4">
                  {activeQuest.status === 'active' ? (
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateQuestStatus(activeQuest.id, 'paused')
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 cursor-pointer"
                    >
                      <Pause className="h-3.5 w-3.5" />
                      <span>Pause Quest</span>
                    </button>
                  ) : (
                    activeQuest.status === 'paused' && (
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateQuestStatus(activeQuest.id, 'active')
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>Resume Quest</span>
                      </button>
                    )
                  )}

                  {activeQuest.status !== 'terminated' && (
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateQuestStatus(activeQuest.id, 'terminated')
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/25 cursor-pointer"
                    >
                      <Square className="h-3.5 w-3.5" />
                      <span>Terminate Quest</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Right: All Required Live Quest Metrics */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-7">
              {[
                {
                  label: 'Total Question Goal',
                  value: activeQuest.overallGoal.toLocaleString(),
                  sub: `Start target ${activeQuest.startingTarget}/day`,
                  Icon: Target,
                  tone: 'text-white',
                },
                {
                  label: 'Total Completed',
                  value: metrics.totalCompleted.toLocaleString(),
                  sub: `${metrics.overallPct}% overall completed`,
                  Icon: CheckCircle2,
                  tone: 'text-emerald-400',
                },
                {
                  label: 'Current Daily Target',
                  value: `${metrics.currentDailyTarget}`,
                  sub: `+${activeQuest.dailyIncrement}/day AI Studio rule`,
                  Icon: TrendingUp,
                  tone: 'text-blue-300',
                },
                {
                  label: 'Completed Today',
                  value: `${metrics.todayCompleted}`,
                  sub: `${metrics.dailyPctCapped}% daily completion`,
                  Icon: BarChart3,
                  tone: 'text-emerald-400',
                },
                {
                  label: 'Remaining Today',
                  value: `${metrics.todayRemaining}`,
                  sub: `${formatCountdownHms(metrics.windowRemainingMs)} left (25h)`,
                  Icon: Clock,
                  tone: 'text-amber-300',
                },
                {
                  label: 'Days Elapsed / Left',
                  value: `${metrics.daysElapsed}d / ${metrics.daysRemaining}d`,
                  sub: `${formatShortDate(activeQuest.startDate)} -> ${formatShortDate(activeQuest.expectedEndDate)}`,
                  Icon: CalendarDays,
                  tone: 'text-white',
                },
                {
                  label: 'Current Streak',
                  value: `${inspectedUser.streak}d`,
                  sub: 'Unlocks after 100% daily Qs',
                  Icon: Flame,
                  tone: 'text-emerald-400',
                },
                {
                  label: 'Total XP Earned (DQR)',
                  value: inspectedUser.xp.toLocaleString(),
                  sub: `Lv ${inspectedUser.level} · ${parseQuestionsCount(inspectedUser.reportCard?.totalQuestionsStudied).toLocaleString()} Report Card Qs`,
                  Icon: Award,
                  tone: 'text-blue-300',
                },
                {
                  label: 'Completion Status',
                  value:
                    activeQuest.status === 'completed'
                      ? 'Completed'
                      : `${(activeQuest.overallGoal - metrics.totalCompleted).toLocaleString()} left`,
                  sub: activeQuest.completedAt
                    ? `Finished ${formatShortDate(activeQuest.completedAt)}`
                    : 'Cumulative goal remaining',
                  Icon: Sparkles,
                  tone:
                    activeQuest.status === 'completed'
                      ? 'text-emerald-400'
                      : 'text-slate-200',
                },
              ].map((stat) => {
                const Icon = stat.Icon;
                return (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-slate-700/50 bg-[#101e38] p-3.5"
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>{stat.label}</span>
                      <Icon className="h-3.5 w-3.5 text-blue-400" />
                    </div>
                    <p
                      className={`mt-1.5 font-mono text-xl font-bold tabular-nums ${stat.tone}`}
                    >
                      {stat.value}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[10px] text-slate-400">
                      {stat.sub}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ADMIN DAILY COMPLETION ENTRY / CORRECTION PANEL */}
          {isAdmin && activeQuest.status !== 'terminated' && (
            <form
              onSubmit={handleLogSubmit}
              className="rounded-2xl border border-slate-700/50 bg-[#101e38] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                    <Edit3 className="h-4 w-4 text-blue-400" />
                    <span>Log or Correct Daily Questions Completed</span>
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Formula: Completion % = min(100, (Completed / Daily Target) × 100). Raw counts above target are preserved and audited.
                  </p>
                </div>
                <span className="font-mono text-xs tabular-nums text-blue-300">
                  Target for {logDate}:{' '}
                  {computeQuestDailyTargetForDate(activeQuest, logDate)} Qs
                </span>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-4">
                <label className="block text-xs text-slate-400">
                  Date
                  <input
                    type="date"
                    value={logDate}
                    onChange={(e) => setLogDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-[#081020] px-3 py-2 font-mono text-xs text-white"
                  />
                </label>

                <label className="block text-xs text-slate-400">
                  Questions Completed
                  <input
                    type="number"
                    min={0}
                    value={logCompleted}
                    onChange={(e) =>
                      setLogCompleted(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-[#081020] px-3 py-2 font-mono text-xs font-bold text-emerald-300"
                  />
                </label>

                <label className="block text-xs text-slate-400 sm:col-span-2">
                  Audit Note (Optional)
                  <div className="mt-1 flex gap-2">
                    <input
                      type="text"
                      value={logNote}
                      onChange={(e) => setLogNote(e.target.value)}
                      placeholder="Daily verification or correction reason..."
                      className="flex-1 rounded-xl border border-slate-700 bg-[#081020] px-3 py-2 text-xs text-white"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-500 cursor-pointer whitespace-nowrap"
                    >
                      Save Log
                    </button>
                  </div>
                </label>
              </div>

              {(() => {
                const targetForDate = computeQuestDailyTargetForDate(activeQuest, logDate);
                const pct =
                  targetForDate > 0
                    ? Math.min(100, Math.round((logCompleted / targetForDate) * 100))
                    : 0;
                const unlocks = targetForDate > 0 && logCompleted >= targetForDate;
                return (
                  <div
                    className={`mt-3 rounded-xl border px-3.5 py-2 text-xs ${
                      unlocks
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                        : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                    }`}
                  >
                    {unlocks
                      ? `100% Daily Target Reached (${logCompleted}/${targetForDate} Qs) — Saving unlocks Streak, XP & Report Card Questions Studied for ${logDate}.`
                      : `${pct}% of Daily Target (${logCompleted}/${targetForDate} Qs) — Streak, XP & Report Card Questions remain locked until all ${targetForDate} daily questions are complete.`}
                  </div>
                );
              })()}
            </form>
          )}

          {/* 6 REAL DATABASE-BACKED CHARTS */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                Real-Time Quest Analytics (6 Live Charts)
              </h3>
              <span className="font-mono text-[11px] tabular-nums text-slate-400">
                {metrics.questLogs.length} daily database record(s)
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <MiniSvgBarChart
                title="1. Daily Questions Completed"
                subtitle="Actual completed questions vs daily target silhouette"
                points={chartsData.dailyCompleted}
                barColor="#3b82f6"
              />
              <MiniSvgBarChart
                title="2. Daily Question Targets"
                subtitle="AI Studio incremental daily question targets"
                points={chartsData.dailyTargets}
                barColor="#6366f1"
              />
              <MiniSvgAreaChart
                title="3. Cumulative Questions Completed"
                subtitle={`Progress toward ${activeQuest.overallGoal.toLocaleString()} question goal`}
                points={chartsData.cumulativeCompleted}
                strokeColor="#38bdf8"
              />
              <MiniSvgAreaChart
                title="4. Overall Quest Progression %"
                subtitle="Cumulative completion curve (0–100%)"
                points={chartsData.overallProgression}
                strokeColor="#10b981"
                maxOverride={100}
              />
              <MiniSvgBarChart
                title="5. Daily Completion Percentage"
                subtitle="Capped at 100% per day; full raw counts saved"
                points={chartsData.dailyCompletionPct}
                barColor="#2563eb"
                maxOverride={100}
                unit="%"
              />
              <MiniSvgAreaChart
                title="6. Streak History"
                subtitle="Recorded streak trajectory from progression logs"
                points={chartsData.streakHistory}
                strokeColor="#f59e0b"
              />
            </div>
          </div>

          {/* AUDIT HISTORY LOG */}
          <div className="rounded-2xl border border-slate-700/50 bg-[#101e38] p-5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                <History className="h-4 w-4 text-blue-400" />
                <span>Progression &amp; Correction Audit History</span>
              </h3>
              <span className="font-mono text-[11px] text-slate-400">
                {userAuditLogs.length} entries
              </span>
            </div>

            {userAuditLogs.length === 0 ? (
              <p className="mt-4 text-xs text-slate-400">
                Audit records appear automatically when quests are created, daily counts logged/edited, or assignments issued.
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-700/60 font-mono text-[10px] uppercase text-slate-400">
                      <th className="py-2 pr-3">Date</th>
                      <th className="py-2 pr-3">Action</th>
                      <th className="py-2 pr-3">Change</th>
                      <th className="py-2 pr-3">Note</th>
                      <th className="py-2">Actor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {userAuditLogs.map((entry) => {
                      const actor = users.find((u) => u.id === entry.actorId);
                      return (
                        <tr key={entry.id}>
                          <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-400 whitespace-nowrap">
                            {new Date(entry.createdAt).toLocaleString()}
                          </td>
                          <td className="py-2.5 pr-3 font-semibold text-blue-300 whitespace-nowrap">
                            {entry.actionType.replace(/_/g, ' ')}
                          </td>
                          <td className="py-2.5 pr-3 font-mono tabular-nums text-white whitespace-nowrap">
                            {entry.previousValue} → {entry.newValue}
                            {entry.xpDelta > 0 && (
                              <span className="ml-1.5 text-emerald-400">
                                (+{entry.xpDelta} XP)
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 text-slate-300">
                            {entry.note || '—'}
                          </td>
                          <td className="py-2.5 text-slate-400 whitespace-nowrap">
                            {actor?.fullName || entry.actorId}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* QUEST COMPLETION CELEBRATION MODAL */}
      {celebrateQuest && (
        <div
          onClick={() => setCelebrateQuest(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-emerald-400/50 bg-gradient-to-b from-[#0f293a] via-[#0e1e38] to-[#081020] p-7 text-center shadow-2xl"
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-emerald-400/40 bg-emerald-500/20 text-emerald-300 animate-bounce">
              <Sparkles className="h-8 w-8" />
            </div>
            <p className="mt-4 font-mono text-xs font-bold tracking-[0.2em] text-emerald-400 uppercase">
              Overall Goal Achieved
            </p>
            <h3 className="mt-1 text-2xl font-bold text-white">
              Quest Completed!
            </h3>
            <p className="mt-2 text-sm text-slate-300">
              {celebrateQuest.title} has reached 100% completion. Quest history and analytics remain permanently preserved.
            </p>
            <button
              type="button"
              onClick={() => setCelebrateQuest(null)}
              className="mt-6 w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
            >
              Continue
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
