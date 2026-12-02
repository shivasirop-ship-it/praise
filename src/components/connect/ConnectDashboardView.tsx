import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardList,
  Clock,
  Flame,
  MessageSquare,
  ShieldCheck,
  Target,
  Users,
} from 'lucide-react';
import {
  ConnectSectionId,
  ConnectStateBundle,
  DqrUser,
} from '../../types';
import {
  computeQuestMetrics,
  formatCountdownHms,
  formatShortDate,
  formatShortTime,
  getPendingAssignmentsCount,
  getTotalUnreadMessagesCount,
} from '../../utils/connectHelpers';
import { parseQuestionsCount } from '../../utils/rivalHelpers';
import { getLocalDayKey } from '../../utils/yearEndHelpers';
import { AssignmentStatusLabel, ConnectAvatar } from './ConnectSharedUi';

interface ConnectDashboardViewProps {
  currentUser: DqrUser;
  users: DqrUser[];
  state: ConnectStateBundle;
  onNavigateSection: (section: ConnectSectionId) => void;
  onOpenAdminInspector?: () => void;
}

export function ConnectDashboardView({
  currentUser,
  users,
  state,
  onNavigateSection,
  onOpenAdminInspector,
}: ConnectDashboardViewProps) {
  const isAdmin = currentUser.role === 'admin';
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const unreadCount = getTotalUnreadMessagesCount(state, currentUser.id, now);
  const pendingAssignments = getPendingAssignmentsCount(
    state.assignments,
    currentUser.id,
    isAdmin
  );

  const myAssignments = isAdmin
    ? state.assignments
    : state.assignments.filter((a) => a.userId === currentUser.id);

  const activeQuest =
    state.quests.find(
      (q) => q.userId === currentUser.id && q.status === 'active'
    ) ||
    state.quests.find(
      (q) => q.userId === currentUser.id && q.status !== 'terminated'
    ) ||
    null;

  const questMetrics = activeQuest
    ? computeQuestMetrics(activeQuest, state.questDailyProgress, now)
    : null;

  const todayKey = getLocalDayKey(new Date(now));
  const todayAssignments = myAssignments.filter(
    (a) =>
      a.assignedDate === todayKey ||
      (a.issuedAt ? getLocalDayKey(new Date(a.issuedAt)) === todayKey : false)
  );
  const completedTodayAssignments = todayAssignments.filter(
    (a) => a.status === 'submitted' || a.status === 'reviewed'
  );

  const activeMemberAssignment = myAssignments
    .filter((a) => a.status === 'issued' || a.status === 'in_progress')
    .sort((a, b) => a.dueAt - b.dueAt)[0];

  const todayTarget = questMetrics
    ? questMetrics.currentDailyTarget
    : todayAssignments.reduce((sum, a) => sum + a.questionCount, 0) ||
      activeMemberAssignment?.questionCount ||
      0;
  const todayCompleted = questMetrics
    ? questMetrics.todayCompleted
    : completedTodayAssignments.reduce((sum, a) => sum + a.questionCount, 0);
  const todayRemaining = Math.max(0, todayTarget - todayCompleted);
  const dailyPct =
    todayTarget > 0
      ? Math.min(100, Math.round((todayCompleted / todayTarget) * 100))
      : 0;

  const activeDeadlineMs = activeMemberAssignment
    ? Math.max(0, activeMemberAssignment.dueAt - now)
    : questMetrics
      ? questMetrics.windowRemainingMs
      : 0;

  const recentMessages = state.messages
    .filter((m) => !m.deletedAt && m.expiresAt > now)
    .filter((m) =>
      state.participants.some(
        (p) =>
          p.conversationId === m.conversationId &&
          p.userId === currentUser.id &&
          !p.removedAt
      )
    )
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 4);

  const recentAssignments = [...myAssignments]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 4);

  const overallQuestPct = questMetrics ? questMetrics.overallPct : 0;
  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (overallQuestPct / 100) * ringCircumference;

  const onlineMembersCount = users.filter((u) => u.isOnline).length;
  const pendingReportsCount = state.reports.filter(
    (r) => r.status === 'pending'
  ).length;

  return (
    <div className="space-y-6">
      {/* System Overview Header Banner */}
      <div className="rounded-2xl border border-blue-500/20 bg-gradient-to-br from-[#0e1d3a] via-[#101e38] to-[#0a1428] p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="font-mono text-[11px] font-semibold tracking-[0.2em] text-blue-400 uppercase">
              DQR Connect · Command Overview
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Welcome back, {currentUser.fullName}
            </h1>
            <p className="mt-1.5 text-sm text-slate-400">
              {isAdmin
                ? `Managing ${users.length} members · ${pendingAssignments} assignments awaiting action · ${pendingReportsCount} pending moderation reports.`
                : 'Track your personalized daily assignments, 25-hour question cycles, long-term Daily Quest, and real-time community chats.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl border border-slate-700/60 bg-[#091326] px-4 py-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                <Clock className="h-3.5 w-3.5 text-amber-400" />
                <span>25h Cycle Timer</span>
              </div>
              <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-amber-300">
                {activeDeadlineMs > 0
                  ? formatCountdownHms(activeDeadlineMs)
                  : `${state.settings.dailyWindowHours}:00:00`}
              </p>
            </div>

            {isAdmin && onOpenAdminInspector && (
              <button
                type="button"
                onClick={onOpenAdminInspector}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-xs font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Connect Admin Center</span>
              </button>
            )}
          </div>
        </div>

        {/* 5 Primary Live Stat Counters */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <button
            type="button"
            onClick={() => onNavigateSection('chats')}
            className="rounded-xl border border-slate-700/50 bg-[#0b162c] p-3.5 text-left transition-colors hover:border-blue-500/50 cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Unread Chats</span>
              <MessageSquare className="h-4 w-4 text-blue-400" />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-white">
              {unreadCount}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              72h auto-expiring messages
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigateSection('assignments')}
            className="rounded-xl border border-slate-700/50 bg-[#0b162c] p-3.5 text-left transition-colors hover:border-blue-500/50 cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{isAdmin ? 'Assignments Queue' : 'Pending Tasks'}</span>
              <ClipboardList className="h-4 w-4 text-amber-400" />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-white">
              {pendingAssignments}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              {isAdmin ? 'Not issued / submitted' : 'Ready to solve'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigateSection('daily-quest')}
            className="rounded-xl border border-slate-700/50 bg-[#0b162c] p-3.5 text-left transition-colors hover:border-blue-500/50 cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Today&apos;s Target</span>
              <Target className="h-4 w-4 text-blue-400" />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-white">
              {todayCompleted}/{todayTarget || '—'}
            </p>
            <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-400">
              {todayTarget > 0 ? `${todayRemaining} remaining · ${dailyPct}%` : 'No active target'}
            </p>
          </button>

          <div className="rounded-xl border border-slate-700/50 bg-[#0b162c] p-3.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Current Streak</span>
              <Flame className="h-4 w-4 text-emerald-400" />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-emerald-400">
              {currentUser.streak}d
            </p>
            <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-400">
              {parseQuestionsCount(
                currentUser.reportCard?.totalQuestionsStudied
              ).toLocaleString()}{' '}
              total Qs
            </p>
          </div>

          <div className="col-span-2 rounded-xl border border-slate-700/50 bg-[#0b162c] p-3.5 sm:col-span-1">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Total XP</span>
              <Award className="h-4 w-4 text-blue-400" />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-white">
              {currentUser.xp.toLocaleString()}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Level {currentUser.level} · DQR Ledger
            </p>
          </div>
        </div>
      </div>

      {/* Main Split Grid: Daily Quest Progress + Quick Section Navigation */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Daily Quest Snapshot */}
        <div className="rounded-2xl border border-slate-700/50 bg-[#101e38] p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white">
                Individual Daily Quest
              </h2>
              <p className="text-xs text-slate-400">
                {activeQuest
                  ? activeQuest.title
                  : isAdmin
                    ? 'Assign personalized long-term quests in Daily Quest.'
                    : 'No quest assigned yet by Admin.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateSection('daily-quest')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-400 hover:text-blue-300 cursor-pointer whitespace-nowrap"
            >
              <span>Open Quest</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {activeQuest && questMetrics ? (
            <div className="mt-5 space-y-5">
              <div className="flex items-center gap-5">
                <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
                  <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100">
                    <circle
                      cx="50"
                      cy="50"
                      r={ringRadius}
                      fill="none"
                      stroke="rgba(51,65,85,0.55)"
                      strokeWidth="9"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r={ringRadius}
                      fill="none"
                      stroke="url(#connectDashGrad)"
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                    />
                    <defs>
                      <linearGradient
                        id="connectDashGrad"
                        x1="0%"
                        y1="0%"
                        x2="100%"
                        y2="0%"
                      >
                        <stop offset="0%" stopColor="#2563eb" />
                        <stop offset="100%" stopColor="#38bdf8" />
                      </linearGradient>
                    </defs>
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono text-lg font-bold tabular-nums text-white">
                      {overallQuestPct}%
                    </span>
                    <span className="text-[10px] text-slate-400">Overall</span>
                  </div>
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-slate-400">Cumulative Completed</span>
                    <span className="font-mono font-bold tabular-nums text-white">
                      {questMetrics.totalCompleted.toLocaleString()} /{' '}
                      {activeQuest.overallGoal.toLocaleString()} Qs
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      style={{ width: `${overallQuestPct}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-blue-600 via-blue-500 to-cyan-400 transition-all duration-300"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 font-mono tabular-nums">
                    <span>Day {questMetrics.daysElapsed}</span>
                    <span>·</span>
                    <span>{questMetrics.daysRemaining}d left</span>
                    <span>·</span>
                    <span className="text-emerald-400">
                      +{activeQuest.dailyIncrement}/day rule
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 border-t border-slate-700/50 pt-4 text-center">
                <div className="rounded-xl bg-[#0b162c] p-2.5">
                  <p className="text-[11px] text-slate-400">Today Target</p>
                  <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-white">
                    {questMetrics.currentDailyTarget}
                  </p>
                </div>
                <div className="rounded-xl bg-[#0b162c] p-2.5">
                  <p className="text-[11px] text-slate-400">Completed</p>
                  <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-emerald-400">
                    {questMetrics.todayCompleted}
                  </p>
                </div>
                <div className="rounded-xl bg-[#0b162c] p-2.5">
                  <p className="text-[11px] text-slate-400">Remaining</p>
                  <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-amber-300">
                    {questMetrics.todayRemaining}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-6 rounded-xl border border-dashed border-slate-700/70 bg-[#0b162c]/60 p-6 text-center">
              <Target className="mx-auto h-8 w-8 text-blue-400/70" />
              <p className="mt-2 text-sm font-medium text-slate-300">
                {isAdmin
                  ? `${state.quests.filter((q) => q.status === 'active').length} active member quest(s) running`
                  : 'Your Daily Quest will appear here once created by Admin.'}
              </p>
              <button
                type="button"
                onClick={() => onNavigateSection('daily-quest')}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
              >
                <span>{isAdmin ? 'Create or Manage Quests' : 'View Quest Progress'}</span>
              </button>
            </div>
          )}
        </div>

        {/* 5 Sections Navigation Cards */}
        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
          {[
            {
              id: 'assignments' as ConnectSectionId,
              title: 'Assignments',
              desc: isAdmin
                ? 'Issue independent question sets per member, verify images, and click MARK QUESTIONS AS GIVEN.'
                : 'View your personalized daily questions, zoom assignment sheets, and submit answers within 25h.',
              meta: `${myAssignments.length} total · ${pendingAssignments} pending`,
              Icon: ClipboardList,
              accent: 'text-blue-400',
            },
            {
              id: 'chats' as ConnectSectionId,
              title: 'Chats & Global Group',
              desc: 'Private Admin/Member DMs and DQR GLOBAL COMMUNITY with compressed images and 72h auto-expiry.',
              meta: `${unreadCount} unread · ${state.conversations.length} active channels`,
              Icon: MessageSquare,
              accent: 'text-cyan-400',
            },
            {
              id: 'members' as ConnectSectionId,
              title: 'Members Directory',
              desc: 'Browse member XP, streaks, daily targets, quest completion, and start conversations or manage blocks.',
              meta: `${users.length} members · ${onlineMembersCount} online`,
              Icon: Users,
              accent: 'text-emerald-400',
            },
            {
              id: 'daily-quest' as ConnectSectionId,
              title: 'Daily Quest & Charts',
              desc: 'Track cumulative goal completion, 25h daily window countdown, 6 live charts, and audit history.',
              meta: activeQuest
                ? `${overallQuestPct}% complete`
                : `${state.quests.filter((q) => q.status !== 'terminated').length} total quests`,
              Icon: Target,
              accent: 'text-amber-400',
            },
          ].map((card) => {
            const Icon = card.Icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onNavigateSection(card.id)}
                className="flex flex-col justify-between rounded-2xl border border-slate-700/50 bg-[#101e38] p-5 text-left transition-colors hover:border-blue-500/60 cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <Icon className={`h-5 w-5 ${card.accent}`} />
                    <ArrowRight className="h-4 w-4 text-slate-500" />
                  </div>
                  <h3 className="mt-3 text-base font-bold text-white">
                    {card.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {card.desc}
                  </p>
                </div>
                <p className="mt-4 font-mono text-[11px] font-semibold tabular-nums text-blue-300">
                  {card.meta}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Feed: Recent Assignments & Recent Messages */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-700/50 bg-[#101e38] p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Recent Assignments</h3>
            <button
              type="button"
              onClick={() => onNavigateSection('assignments')}
              className="text-xs font-semibold text-blue-400 hover:text-blue-300 cursor-pointer"
            >
              View All
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            {recentAssignments.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                No assignments recorded yet.
              </p>
            ) : (
              recentAssignments.map((a) => {
                const targetUser = users.find((u) => u.id === a.userId);
                const statusInfo = AssignmentStatusLabel(a.status);
                return (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-700/40 bg-[#0b162c] px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">
                        {a.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-400 font-mono tabular-nums">
                        {isAdmin && targetUser ? `${targetUser.fullName} · ` : ''}
                        {a.questionCount} Qs · {formatShortDate(a.assignedDate)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`h-2 w-2 rounded-full ${statusInfo.dotClass}`} />
                      <span className={`text-xs font-semibold ${statusInfo.textClass}`}>
                        {statusInfo.label}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-700/50 bg-[#101e38] p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              Recent Chat Activity
            </h3>
            <button
              type="button"
              onClick={() => onNavigateSection('chats')}
              className="text-xs font-semibold text-blue-400 hover:text-blue-300 cursor-pointer"
            >
              Open Messenger
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            {recentMessages.length === 0 ? (
              <div className="py-6 text-center">
                <CheckCircle2 className="mx-auto h-6 w-6 text-slate-500" />
                <p className="mt-2 text-xs text-slate-400">
                  No active chat messages. Messages auto-expire after 72 hours.
                </p>
              </div>
            ) : (
              recentMessages.map((m) => {
                const sender = users.find((u) => u.id === m.senderId);
                const conv = state.conversations.find(
                  (c) => c.id === m.conversationId
                );
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onNavigateSection('chats')}
                    className="flex w-full items-center gap-3 rounded-xl border border-slate-700/40 bg-[#0b162c] px-3.5 py-2.5 text-left hover:border-blue-500/40 cursor-pointer"
                  >
                    <ConnectAvatar user={sender} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-white">
                          {sender?.fullName || 'Member'}{' '}
                          <span className="font-normal text-slate-400">
                            · {conv?.title || 'Direct Message'}
                          </span>
                        </p>
                        <span className="font-mono text-[10px] tabular-nums text-slate-400 shrink-0">
                          {formatShortTime(m.createdAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-300">
                        {m.body.trim() ? m.body : '[Image attachment]'}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
