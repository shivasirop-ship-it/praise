import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Flame,
  MessageSquare,
  Search,
  ShieldCheck,
  Target,
  Users,
} from 'lucide-react';
import { ConnectSectionId, ConnectStateBundle, DqrUser } from '../../types';
import {
  computeQuestMetrics,
  formatShortDate,
} from '../../utils/connectHelpers';
import { getLocalDayKey } from '../../utils/yearEndHelpers';
import { AssignmentStatusLabel, ConnectAvatar } from './ConnectSharedUi';

interface ConnectAdminViewProps {
  users: DqrUser[];
  state: ConnectStateBundle;
  onNavigateSection: (section: ConnectSectionId) => void;
  onOpenMemberChat: (userId: string) => Promise<void>;
}

export function ConnectAdminView({
  users,
  state,
  onNavigateSection,
  onOpenMemberChat,
}: ConnectAdminViewProps) {
  const [search, setSearch] = useState('');
  const [inspectedMemberId, setInspectedMemberId] = useState<string>(
    () => users.find((u) => u.role === 'member')?.id || users[0]?.id || ''
  );

  const todayKey = getLocalDayKey();
  const now = Date.now();
  const members = useMemo(() => users.filter((u) => u.role === 'member'), [users]);

  const adminStats = useMemo(() => {
    const startOfToday = new Date(`${todayKey}T00:00:00`).getTime();
    const activeChats = state.conversations.length;
    const messagesToday = state.messages.filter(
      (m) => !m.deletedAt && m.expiresAt > now && m.createdAt >= startOfToday
    ).length;
    const issuedToday = state.assignments.filter(
      (a) => a.issuedAt && a.issuedAt >= startOfToday
    ).length;
    const pendingAssignments = state.assignments.filter(
      (a) => a.status === 'not_issued'
    ).length;
    const dailySubmissions = state.submissions.filter(
      (s) => s.createdAt >= startOfToday
    ).length;
    const activeQuests = state.quests.filter(
      (q) => q.status === 'active'
    ).length;
    const completedQuests = state.quests.filter(
      (q) => q.status === 'completed'
    ).length;

    const behindToday = members.filter((m) => {
      const q = state.quests.find(
        (item) => item.userId === m.id && item.status === 'active'
      );
      if (!q) return false;
      const metrics = computeQuestMetrics(q, state.questDailyProgress, now);
      return metrics.todayCompleted < metrics.currentDailyTarget;
    });

    const avgStreak =
      members.length > 0
        ? Math.round(
            (members.reduce((sum, m) => sum + m.streak, 0) / members.length) * 10
          ) / 10
        : 0;

    return {
      totalMembers: members.length,
      activeChats,
      messagesToday,
      issuedToday,
      pendingAssignments,
      dailySubmissions,
      activeQuests,
      completedQuests,
      behindToday,
      avgStreak,
    };
  }, [members, state, todayKey, now]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter(
      (m) =>
        !q ||
        m.fullName.toLowerCase().includes(q) ||
        m.username.toLowerCase().includes(q)
    );
  }, [members, search]);

  const inspectedMember =
    users.find((u) => u.id === inspectedMemberId) || members[0] || null;

  const inspectorData = useMemo(() => {
    if (!inspectedMember) return null;
    const memberAssignments = state.assignments
      .filter((a) => a.userId === inspectedMember.id)
      .sort((a, b) => b.createdAt - a.createdAt);
    const memberQuest =
      state.quests.find(
        (q) => q.userId === inspectedMember.id && q.status === 'active'
      ) ||
      state.quests.find(
        (q) => q.userId === inspectedMember.id && q.status !== 'terminated'
      ) ||
      null;
    const questMetrics = memberQuest
      ? computeQuestMetrics(memberQuest, state.questDailyProgress, now)
      : null;
    const memberAudits = state.progressionAudit
      .filter((a) => a.userId === inspectedMember.id)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 12);
    const memberConvs = state.conversations.filter((c) =>
      state.participants.some(
        (p) => p.conversationId === c.id && p.userId === inspectedMember.id
      )
    );
    return {
      memberAssignments,
      memberQuest,
      questMetrics,
      memberAudits,
      memberConvs,
    };
  }, [inspectedMember, state, now]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-500/25 bg-gradient-to-br from-[#0e1d3a] via-[#101e38] to-[#0b152a] p-5">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-[0.2em] text-blue-400 uppercase">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Admin Connect Control Center</span>
          </p>
          <h2 className="mt-1 text-xl font-bold text-white sm:text-2xl">
            DQR Connect Operations &amp; Member Inspector
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Monitor member targets, daily submissions, quest completions, streak trends, and inspect individual history.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigateSection('assignments')}
            className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
          >
            Open Assignments Queue
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('daily-quest')}
            className="rounded-xl border border-slate-700 bg-[#0b162c] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-blue-500/50 cursor-pointer"
          >
            Manage Quests
          </button>
        </div>
      </div>

      {/* 10 ADMIN KPI COUNTERS */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: 'Total Members', val: adminStats.totalMembers, Icon: Users, cls: 'text-white' },
          { label: 'Active Chats', val: adminStats.activeChats, Icon: MessageSquare, cls: 'text-blue-300' },
          { label: 'Messages Today', val: adminStats.messagesToday, Icon: MessageSquare, cls: 'text-cyan-300' },
          { label: 'Issued Today', val: adminStats.issuedToday, Icon: ClipboardCheck, cls: 'text-emerald-400' },
          { label: 'Pending Issue', val: adminStats.pendingAssignments, Icon: AlertTriangle, cls: 'text-amber-300' },
          { label: 'Submissions Today', val: adminStats.dailySubmissions, Icon: CheckCircle2, cls: 'text-emerald-400' },
          { label: 'Active Quests', val: adminStats.activeQuests, Icon: Target, cls: 'text-blue-300' },
          { label: 'Completed Quests', val: adminStats.completedQuests, Icon: Award, cls: 'text-emerald-400' },
          { label: 'Behind Today Target', val: adminStats.behindToday.length, Icon: AlertTriangle, cls: 'text-amber-300' },
          { label: 'Avg Member Streak', val: `${adminStats.avgStreak}d`, Icon: Flame, cls: 'text-emerald-400' },
        ].map((kpi) => {
          const Icon = kpi.Icon;
          return (
            <div
              key={kpi.label}
              className="rounded-xl border border-slate-700/50 bg-[#101e38] p-3.5"
            >
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>{kpi.label}</span>
                <Icon className="h-3.5 w-3.5 text-blue-400" />
              </div>
              <p className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${kpi.cls}`}>
                {kpi.val}
              </p>
            </div>
          );
        })}
      </div>

      {/* SPLIT INSPECTOR: MEMBER LIST (LEFT) + DEEP MEMBER INSPECTOR (RIGHT) */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-700/50 bg-[#101e38] p-4 lg:col-span-4 space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter members..."
              className="w-full rounded-xl border border-slate-700 bg-[#081020] py-2 pr-3 pl-9 text-xs text-white focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="max-h-[480px] space-y-1.5 overflow-y-auto pr-1">
            {filteredMembers.map((m) => {
              const selected = inspectedMember?.id === m.id;
              const isBehind = adminStats.behindToday.some((b) => b.id === m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setInspectedMemberId(m.id)}
                  className={`flex w-full items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-blue-500 bg-blue-600/20'
                      : 'border-slate-700/40 bg-[#0b162c] hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ConnectAvatar user={m} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-white">
                        {m.fullName}
                      </p>
                      <p className="font-mono text-[10px] tabular-nums text-slate-400">
                        XP {m.xp.toLocaleString()} · 🔥 {m.streak}d
                      </p>
                    </div>
                  </div>
                  {isBehind && (
                    <span className="font-mono text-[10px] font-semibold text-amber-300 shrink-0">
                      Behind
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* INSPECTOR PANEL */}
        <div className="rounded-2xl border border-slate-700/50 bg-[#101e38] p-5 lg:col-span-8">
          {!inspectedMember || !inspectorData ? (
            <p className="text-sm text-slate-400">
              Select a member to inspect.
            </p>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700/50 pb-4">
                <div className="flex items-center gap-3">
                  <ConnectAvatar user={inspectedMember} size="lg" />
                  <div>
                    <h3 className="text-lg font-bold text-white">
                      {inspectedMember.fullName}
                    </h3>
                    <p className="font-mono text-xs text-slate-400">
                      @{inspectedMember.username} · Level {inspectedMember.level} ·{' '}
                      {inspectedMember.xp.toLocaleString()} XP ·{' '}
                      {inspectedMember.streak}d streak
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void onOpenMemberChat(inspectedMember.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-500 cursor-pointer"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Open Private Chat</span>
                </button>
              </div>

              {/* Quest Summary */}
              <div className="rounded-xl border border-slate-700/50 bg-[#0b162c] p-4">
                <p className="text-xs font-bold text-blue-300">
                  Daily Quest Status
                </p>
                {inspectorData.memberQuest && inspectorData.questMetrics ? (
                  <div className="mt-2 grid gap-3 sm:grid-cols-4 font-mono text-xs tabular-nums">
                    <div>
                      <span className="text-slate-400">Quest</span>
                      <p className="mt-0.5 truncate font-sans font-semibold text-white">
                        {inspectorData.memberQuest.title}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400">Today Target / Done</span>
                      <p className="mt-0.5 font-bold text-white">
                        {inspectorData.questMetrics.todayCompleted} /{' '}
                        {inspectorData.questMetrics.currentDailyTarget}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400">Overall Progress</span>
                      <p className="mt-0.5 font-bold text-emerald-400">
                        {inspectorData.questMetrics.totalCompleted} /{' '}
                        {inspectorData.memberQuest.overallGoal} (
                        {inspectorData.questMetrics.overallPct}%)
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400">Days Elapsed</span>
                      <p className="mt-0.5 font-bold text-blue-300">
                        {inspectorData.questMetrics.daysElapsed}d
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="mt-1.5 text-xs text-slate-400">
                    No quest configured for this member yet.
                  </p>
                )}
              </div>

              {/* Assignment History */}
              <div>
                <h4 className="text-xs font-bold tracking-wider text-slate-300 uppercase">
                  Assignment History ({inspectorData.memberAssignments.length})
                </h4>
                <div className="mt-2 space-y-2 max-h-48 overflow-y-auto pr-1">
                  {inspectorData.memberAssignments.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No assignments yet.
                    </p>
                  ) : (
                    inspectorData.memberAssignments.map((a) => {
                      const st = AssignmentStatusLabel(a.status);
                      return (
                        <div
                          key={a.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-700/40 bg-[#0b162c] px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-white">
                              {a.title}
                            </p>
                            <p className="font-mono text-[10px] text-slate-400">
                              {a.questionCount} Qs · {formatShortDate(a.assignedDate)}
                            </p>
                          </div>
                          <span className={`font-semibold shrink-0 ${st.textClass}`}>
                            {st.label}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Audit Trail */}
              <div>
                <h4 className="text-xs font-bold tracking-wider text-slate-300 uppercase">
                  XP &amp; Streak Audit History ({inspectorData.memberAudits.length})
                </h4>
                <div className="mt-2 space-y-1.5 max-h-40 overflow-y-auto pr-1 font-mono text-[11px]">
                  {inspectorData.memberAudits.length === 0 ? (
                    <p className="font-sans text-xs text-slate-500">
                      No Connect progression logs recorded yet.
                    </p>
                  ) : (
                    inspectorData.memberAudits.map((aud) => (
                      <div
                        key={aud.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[#0b162c] px-3 py-2"
                      >
                        <span className="truncate text-slate-200">
                          {aud.actionType.replace(/_/g, ' ')} · {aud.note}
                        </span>
                        <span className="text-emerald-400 shrink-0 tabular-nums">
                          {aud.previousValue} → {aud.newValue}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
