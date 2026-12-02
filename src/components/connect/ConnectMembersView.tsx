import { useMemo, useState } from 'react';
import {
  Award,
  Ban,
  BookOpen,
  Flame,
  Lock,
  MessageSquare,
  Search,
  Target,
  X,
} from 'lucide-react';
import { ConnectStateBundle, DqrUser } from '../../types';
import {
  computeQuestMetrics,
  isBlockedBetween,
} from '../../utils/connectHelpers';
import { parseQuestionsCount } from '../../utils/rivalHelpers';
import { ConnectAvatar } from './ConnectSharedUi';

interface ConnectMembersViewProps {
  currentUser: DqrUser;
  users: DqrUser[];
  state: ConnectStateBundle;
  onStartChatAndOpen: (targetUserId: string) => Promise<void>;
  onToggleBlockUser: (targetUserId: string) => Promise<void>;
}

export function ConnectMembersView({
  currentUser,
  users,
  state,
  onStartChatAndOpen,
  onToggleBlockUser,
}: ConnectMembersViewProps) {
  const [search, setSearch] = useState('');
  const [filterOnline, setFilterOnline] = useState<'all' | 'online'>('all');
  const [selectedMember, setSelectedMember] = useState<DqrUser | null>(null);

  const memberCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users
      .filter((u) => {
        if (filterOnline === 'online' && !u.isOnline) return false;
        if (!q) return true;
        return (
          u.fullName.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q) ||
          (u.favouriteTopic || '').toLowerCase().includes(q)
        );
      })
      .map((u) => {
        const canViewQuest = currentUser.role === 'admin' || u.id === currentUser.id;
        const quest = canViewQuest
          ? state.quests.find((item) => item.userId === u.id && item.status === 'active') ||
            state.quests.find((item) => item.userId === u.id && item.status !== 'terminated') ||
            null
          : null;
        const metrics = quest
          ? computeQuestMetrics(quest, state.questDailyProgress)
          : null;

        return {
          user: u,
          canViewQuest,
          quest,
          dailyTarget: metrics ? metrics.currentDailyTarget : 0,
          dailyCompleted: metrics ? metrics.todayCompleted : 0,
          questPct: metrics ? metrics.overallPct : 0,
        };
      });
  }, [users, search, filterOnline, state.quests, state.questDailyProgress, currentUser.id, currentUser.role]);

  const selectedBlockedByMe = useMemo(() => {
    if (!selectedMember) return false;
    return state.blocks.some(
      (b) =>
        b.blockerId === currentUser.id && b.blockedId === selectedMember.id
    );
  }, [selectedMember, state.blocks, currentUser.id]);

  const selectedBlockedEither = useMemo(() => {
    if (!selectedMember) return false;
    return isBlockedBetween(state.blocks, currentUser.id, selectedMember.id);
  }, [selectedMember, state.blocks, currentUser.id]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-700/50 bg-[#101e38] p-5">
        <div>
          <p className="font-mono text-[11px] font-semibold tracking-[0.2em] text-blue-400 uppercase">
            DQR Connect Directory
          </p>
          <h2 className="mt-1 text-xl font-bold text-white sm:text-2xl">
            Members Directory
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            View public DQR Connect progression stats, start private chats, or manage blocks. Private chats &amp; assignments stay confidential.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or @username..."
              className="rounded-xl border border-slate-700 bg-[#081020] py-2 pr-3 pl-9 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="flex rounded-xl border border-slate-700 bg-[#081020] p-1">
            {(['all', 'online'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setFilterOnline(mode)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                  filterOnline === mode
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {mode === 'all' ? 'All' : 'Online'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {memberCards.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700/70 bg-[#0d1931]/60 p-10 text-center text-sm text-slate-400">
          No members match your search.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {memberCards.map(
            ({ user, canViewQuest, quest, dailyTarget, dailyCompleted, questPct }) => {
              const isSelf = user.id === currentUser.id;
              return (
                <button
                  key={user.id}
                  type="button"
                  onClick={() => setSelectedMember(user)}
                  className="flex flex-col justify-between rounded-2xl border border-slate-700/50 bg-[#101e38] p-5 text-left transition-colors hover:border-blue-500/55 cursor-pointer"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <ConnectAvatar user={user} size="md" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-white">
                            {user.fullName}
                            {isSelf ? ' (You)' : ''}
                          </p>
                          <p className="font-mono text-[11px] text-slate-400">
                            @{user.username} ·{' '}
                            <span
                              className={
                                user.isOnline
                                  ? 'text-emerald-400'
                                  : 'text-slate-400'
                              }
                            >
                              {user.isOnline
                                ? 'Online now'
                                : user.lastLoggedIn || 'Recent'}
                            </span>
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#0b162c] p-3 font-mono text-xs tabular-nums">
                      <div>
                        <span className="text-[10px] text-slate-400">Streak</span>
                        <p className="mt-0.5 font-bold text-emerald-400">
                          {user.streak}d
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400">Total XP</span>
                        <p className="mt-0.5 font-bold text-white">
                          {user.xp.toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400">Daily</span>
                        <p className="mt-0.5 font-bold text-blue-300">
                          {!canViewQuest ? (
                            <span className="inline-flex items-center gap-1 text-slate-400">
                              <Lock className="h-3 w-3" />
                              Private
                            </span>
                          ) : dailyTarget > 0 ? (
                            `${dailyCompleted}/${dailyTarget}`
                          ) : (
                            '—'
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="inline-flex items-center gap-1 text-slate-400">
                          {!canViewQuest ? (
                            <>
                              <Lock className="h-3 w-3 text-slate-500" />
                              <span>Private Daily Quest</span>
                            </>
                          ) : quest ? (
                            quest.title
                          ) : (
                            'No active quest'
                          )}
                        </span>
                        <span className="font-mono font-bold tabular-nums text-blue-300">
                          {!canViewQuest
                            ? 'Hidden'
                            : quest
                              ? `${questPct}%`
                              : '—'}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          style={{ width: `${canViewQuest ? questPct : 0}%` }}
                          className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-400"
                        />
                      </div>
                    </div>
                  </div>
                </button>
              );
            }
          )}
        </div>
      )}

      {/* MEMBER PROFILE MODAL */}
      {selectedMember && (
        <div
          onClick={() => setSelectedMember(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-blue-500/30 bg-[#0e1b35] p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <ConnectAvatar user={selectedMember} size="lg" />
                <div>
                  <h3 className="text-lg font-bold text-white">
                    {selectedMember.fullName}
                  </h3>
                  <p className="font-mono text-xs text-slate-400">
                    @{selectedMember.username} · Level {selectedMember.level}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {selectedMember.bio && (
              <p className="mt-4 rounded-xl border border-slate-700/50 bg-[#081020] p-3 text-xs leading-relaxed text-slate-300">
                {selectedMember.bio}
              </p>
            )}

            <div className="mt-4 grid grid-cols-2 gap-2.5 text-center font-mono sm:grid-cols-4">
              <div className="rounded-xl bg-[#081020] p-3">
                <Flame className="mx-auto h-4 w-4 text-emerald-400" />
                <p className="mt-1 text-sm font-bold tabular-nums text-white">
                  {selectedMember.streak}d
                </p>
                <p className="text-[10px] text-slate-400">Streak</p>
              </div>
              <div className="rounded-xl bg-[#081020] p-3">
                <Award className="mx-auto h-4 w-4 text-blue-400" />
                <p className="mt-1 text-sm font-bold tabular-nums text-white">
                  {selectedMember.xp.toLocaleString()}
                </p>
                <p className="text-[10px] text-slate-400">XP</p>
              </div>
              <div className="rounded-xl bg-[#081020] p-3">
                <BookOpen className="mx-auto h-4 w-4 text-amber-400" />
                <p className="mt-1 text-sm font-bold tabular-nums text-white">
                  {parseQuestionsCount(
                    selectedMember.reportCard?.totalQuestionsStudied
                  ).toLocaleString()}
                </p>
                <p className="text-[10px] text-slate-400">Qs Studied</p>
              </div>
              <div className="rounded-xl bg-[#081020] p-3">
                <Target className="mx-auto h-4 w-4 text-cyan-400" />
                <p className="mt-1 text-sm font-bold tabular-nums text-white">
                  {(() => {
                    const canViewSelected =
                      currentUser.role === 'admin' ||
                      selectedMember.id === currentUser.id;
                    if (!canViewSelected) return 'Private';
                    const q =
                      state.quests.find(
                        (x) =>
                          x.userId === selectedMember.id && x.status === 'active'
                      ) ||
                      state.quests.find(
                        (x) =>
                          x.userId === selectedMember.id &&
                          x.status !== 'terminated'
                      );
                    return q
                      ? `${computeQuestMetrics(q, state.questDailyProgress).overallPct}%`
                      : '—';
                  })()}
                </p>
                <p className="text-[10px] text-slate-400">Quest</p>
              </div>
            </div>

            {selectedMember.id !== currentUser.id && (
              <div className="mt-5 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={selectedBlockedEither}
                  onClick={async () => {
                    const targetId = selectedMember.id;
                    setSelectedMember(null);
                    await onStartChatAndOpen(targetId);
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-45 cursor-pointer"
                >
                  <MessageSquare className="h-4 w-4" />
                  <span>
                    {selectedBlockedEither ? 'Messaging Blocked' : 'Message'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void onToggleBlockUser(selectedMember.id)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-bold cursor-pointer ${
                    selectedBlockedByMe
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                  }`}
                >
                  <Ban className="h-4 w-4" />
                  <span>{selectedBlockedByMe ? 'Unblock' : 'Block'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
