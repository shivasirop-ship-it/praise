import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Edit3,
  Eye,
  ImagePlus,
  Loader2,
  Plus,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  ZoomIn,
} from 'lucide-react';
import {
  ConnectAssignment,
  ConnectAssignmentStatus,
  ConnectGlobalSettings,
  ConnectSubmission,
  DqrUser,
  SystemConfig,
} from '../../types';
import { uploadConnectImage } from '../../lib/connectSupabase';
import {
  computeAssignmentDqrRewards,
  formatCountdownHms,
  formatShortDate,
} from '../../utils/connectHelpers';
import { getLocalDayKey } from '../../utils/yearEndHelpers';
import {
  AssignmentStatusLabel,
  ConnectAvatar,
  ConnectImageLightbox,
} from './ConnectSharedUi';

interface ConnectAssignmentsViewProps {
  currentUser: DqrUser;
  users: DqrUser[];
  assignments: ConnectAssignment[];
  submissions: ConnectSubmission[];
  settings: ConnectGlobalSettings;
  systemConfig: SystemConfig;
  onCreateAssignments: (
    items: Omit<
      ConnectAssignment,
      'id' | 'createdAt' | 'updatedAt' | 'issuedAt' | 'issuedBy' | 'xpAwarded' | 'streakDelta' | 'rewardTxId'
    >[]
  ) => Promise<void>;
  onUpdateAssignmentBeforeIssue: (
    assignmentId: string,
    patch: Partial<
      Pick<
        ConnectAssignment,
        'title' | 'instructions' | 'questionCount' | 'assignedDate' | 'imagePath' | 'imageUrl'
      >
    >
  ) => Promise<void>;
  onDeleteUnissuedAssignment: (assignmentId: string) => Promise<void>;
  onMarkQuestionsAsGiven: (assignmentId: string) => Promise<string | null>;
  onMemberUpdateStatus: (
    assignmentId: string,
    status: ConnectAssignmentStatus
  ) => Promise<void>;
  onMemberSubmitAnswer: (
    assignmentId: string,
    answerText: string,
    imagePath: string | null,
    imageUrl: string | null
  ) => Promise<void>;
  onAdminReviewSubmission: (
    submissionId: string,
    assignmentId: string,
    feedback: string
  ) => Promise<void>;
  onAdminCompleteAssignment: (assignmentId: string) => Promise<void>;
}

export function ConnectAssignmentsView({
  currentUser,
  users,
  assignments,
  submissions,
  settings,
  systemConfig,
  onCreateAssignments,
  onUpdateAssignmentBeforeIssue,
  onDeleteUnissuedAssignment,
  onMarkQuestionsAsGiven,
  onMemberUpdateStatus,
  onMemberSubmitAnswer,
  onAdminReviewSubmission,
  onAdminCompleteAssignment,
}: ConnectAssignmentsViewProps) {
  const isAdmin = currentUser.role === 'admin';
  const [now, setNow] = useState(() => Date.now());
  const [statusFilter, setStatusFilter] = useState<'all' | ConnectAssignmentStatus>('all');
  const [memberFilter, setMemberFilter] = useState<string>('all');
  const [lightbox, setLightbox] = useState<{ src: string; title: string } | null>(
    null
  );

  // Admin Create Builder
  const [builderOpen, setBuilderOpen] = useState(isAdmin);
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [perMemberCounts, setPerMemberCounts] = useState<Record<string, number>>({});
  const [assignedDate, setAssignedDate] = useState(() => getLocalDayKey());
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [draftImagePath, setDraftImagePath] = useState<string | null>(null);
  const [draftImageUrl, setDraftImageUrl] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploading, setUploading] = useState(false);
  const [builderError, setBuilderError] = useState('');
  const [publishing, setPublishing] = useState(false);

  // Admin Edit before issuance
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCount, setEditCount] = useState(15);
  const [editDate, setEditDate] = useState('');
  const [editInstructions, setEditInstructions] = useState('');
  const [editImagePath, setEditImagePath] = useState<string | null>(null);
  const [editImageUrl, setEditImageUrl] = useState<string | null>(null);
  const [editUploadPct, setEditUploadPct] = useState(0);

  // Confirmation modal for MARK QUESTIONS AS GIVEN
  const [confirmGiveAssignment, setConfirmGiveAssignment] =
    useState<ConnectAssignment | null>(null);
  const [markingGiven, setMarkingGiven] = useState(false);
  const [completingId, setCompletingId] = useState<string | null>(null);

  // Member Answer Submission state
  const [activeSubmitAssignmentId, setActiveSubmitAssignmentId] = useState<string | null>(
    null
  );
  const [answerText, setAnswerText] = useState('');
  const [answerImgPath, setAnswerImgPath] = useState<string | null>(null);
  const [answerImgUrl, setAnswerImgUrl] = useState<string | null>(null);
  const [answerUploadPct, setAnswerUploadPct] = useState(0);
  const [answerError, setAnswerError] = useState('');
  const [submittingAnswer, setSubmittingAnswer] = useState(false);

  // Admin Review state
  const [reviewTextBySubId, setReviewTextBySubId] = useState<Record<string, string>>(
    {}
  );

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const assignableMembers = useMemo(
    () => users.filter((u) => u.role === 'member'),
    [users]
  );

  const visibleAssignments = useMemo(() => {
    return assignments
      .filter((a) => (isAdmin ? true : a.userId === currentUser.id))
      .filter((a) => (statusFilter === 'all' ? true : a.status === statusFilter))
      .filter((a) =>
        isAdmin && memberFilter !== 'all' ? a.userId === memberFilter : true
      )
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [assignments, isAdmin, currentUser.id, statusFilter, memberFilter]);

  const toggleMemberSelection = (uid: string) => {
    setSelectedMemberIds((prev) => {
      if (prev.includes(uid)) {
        return prev.filter((id) => id !== uid);
      }
      setPerMemberCounts((counts) => ({
        ...counts,
        [uid]: counts[uid] ?? settings.defaultQuestionCount,
      }));
      return [...prev, uid];
    });
  };

  const selectAllMembers = () => {
    const allIds = assignableMembers.map((m) => m.id);
    setSelectedMemberIds(allIds);
    setPerMemberCounts((prev) => {
      const next = { ...prev };
      for (const uid of allIds) {
        if (!next[uid]) next[uid] = settings.defaultQuestionCount;
      }
      return next;
    });
  };

  const uploadBuilderImageFile = async (file: File) => {
    setBuilderError('');
    setUploading(true);
    setUploadProgress(5);
    try {
      const res = await uploadConnectImage(
        file,
        'assignments',
        settings.maxImageSizeMb,
        setUploadProgress
      );
      setDraftImagePath(res.imagePath);
      setDraftImageUrl(res.imageUrl);
    } catch (err) {
      setBuilderError(
        err instanceof Error ? err.message : 'Image upload failed.'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleBuilderImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await uploadBuilderImageFile(file);
  };

  const handlePublishAssignments = async (e: FormEvent) => {
    e.preventDefault();
    setBuilderError('');
    if (selectedMemberIds.length === 0) {
      setBuilderError('Select at least one member to assign.');
      return;
    }
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setBuilderError('Enter an assignment title.');
      return;
    }

    const windowMs =
      (settings.dailyWindowHours || 25) * 60 * 60 * 1000;
    const dueAt = Date.now() + windowMs;

    const batch = selectedMemberIds.map((uid) => ({
      userId: uid,
      title: cleanTitle,
      instructions: instructions.trim(),
      questionCount: Math.max(
        1,
        Math.round(perMemberCounts[uid] || settings.defaultQuestionCount)
      ),
      assignedDate,
      dueAt,
      imagePath: draftImagePath,
      imageUrl: draftImageUrl,
      status: 'not_issued' as ConnectAssignmentStatus,
      createdBy: currentUser.id,
    }));

    setPublishing(true);
    try {
      await onCreateAssignments(batch);
      setTitle('');
      setInstructions('');
      setDraftImagePath(null);
      setDraftImageUrl(null);
      setUploadProgress(0);
      setSelectedMemberIds([]);
    } finally {
      setPublishing(false);
    }
  };

  const startEditing = (a: ConnectAssignment) => {
    setEditingId(a.id);
    setEditTitle(a.title);
    setEditCount(a.questionCount);
    setEditDate(a.assignedDate);
    setEditInstructions(a.instructions);
    setEditImagePath(a.imagePath);
    setEditImageUrl(a.imageUrl);
    setEditUploadPct(0);
  };

  const handleEditImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setEditUploadPct(8);
    try {
      const res = await uploadConnectImage(
        file,
        'assignments',
        settings.maxImageSizeMb,
        setEditUploadPct
      );
      setEditImagePath(res.imagePath);
      setEditImageUrl(res.imageUrl);
    } catch (err) {
      setBuilderError(
        err instanceof Error ? err.message : 'Image upload failed.'
      );
    }
  };

  const uploadAnswerImageFile = async (file: File) => {
    setAnswerError('');
    setAnswerUploadPct(8);
    try {
      const res = await uploadConnectImage(
        file,
        'submissions',
        settings.maxImageSizeMb,
        setAnswerUploadPct
      );
      setAnswerImgPath(res.imagePath);
      setAnswerImgUrl(res.imageUrl);
    } catch (err) {
      setAnswerError(
        err instanceof Error ? err.message : 'Answer image upload failed.'
      );
      setAnswerUploadPct(0);
    }
  };

  const handleAnswerImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await uploadAnswerImageFile(file);
  };

  const handleConfirmMarkGiven = async () => {
    if (!confirmGiveAssignment || markingGiven) return;
    setMarkingGiven(true);
    try {
      await onMarkQuestionsAsGiven(confirmGiveAssignment.id);
      setConfirmGiveAssignment(null);
    } finally {
      setMarkingGiven(false);
    }
  };

  const confirmRewardPreview = useMemo(() => {
    if (!confirmGiveAssignment) return null;
    const target = users.find((u) => u.id === confirmGiveAssignment.userId);
    if (!target) return null;
    return {
      target,
      rewards: computeAssignmentDqrRewards(target, systemConfig),
    };
  }, [confirmGiveAssignment, users, systemConfig]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-700/50 bg-[#101e38] p-5">
        <div>
          <p className="font-mono text-[11px] font-semibold tracking-[0.2em] text-blue-400 uppercase">
            Personalized Daily Practice
          </p>
          <h2 className="mt-1 text-xl font-bold text-white sm:text-2xl">
            Daily Question Assignments
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            {isAdmin
              ? 'Assign independent question counts, issue sheets via MARK QUESTIONS AS GIVEN, and unlock XP, Streak & Report Card questions once completed.'
              : `Each assignment has a ${settings.dailyWindowHours}-hour active window. Complete & submit your questions to unlock XP, Streak, and Report Card updates.`}
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setBuilderOpen((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-500 cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>{builderOpen ? 'Hide Assignment Builder' : 'New Assignment'}</span>
          </button>
        )}
      </div>

      {/* ADMIN ASSIGNMENT BUILDER */}
      {isAdmin && builderOpen && (
        <form
          onSubmit={handlePublishAssignments}
          className="rounded-2xl border border-blue-500/25 bg-[#0e1b35] p-5 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/50 pb-4">
            <div>
              <h3 className="text-base font-bold text-white">
                Create Personalized Assignments
              </h3>
              <p className="text-xs text-slate-400">
                Select one, multiple, or all members and customize each member&apos;s question count individually.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={selectAllMembers}
                className="rounded-lg border border-blue-500/40 bg-blue-500/15 px-3 py-1.5 text-xs font-semibold text-blue-300 hover:bg-blue-500/25 cursor-pointer"
              >
                Select All ({assignableMembers.length})
              </button>
              {selectedMemberIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedMemberIds([])}
                  className="rounded-lg border border-slate-700 bg-[#0b162c] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Member Selection & Per-Member Independent Question Counts */}
          <div>
            <p className="mb-2 text-xs font-semibold text-slate-300">
              1. Select Members &amp; Individual Question Counts
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {assignableMembers.map((m) => {
                const selected = selectedMemberIds.includes(m.id);
                const count =
                  perMemberCounts[m.id] ?? settings.defaultQuestionCount;
                return (
                  <div
                    key={m.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition-colors ${
                      selected
                        ? 'border-blue-500 bg-blue-500/12'
                        : 'border-slate-700/50 bg-[#0b162c]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleMemberSelection(m.id)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                    >
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          selected
                            ? 'border-blue-400 bg-blue-500 text-white'
                            : 'border-slate-600 bg-[#091224]'
                        }`}
                      >
                        {selected && <Check className="h-3 w-3" />}
                      </span>
                      <ConnectAvatar user={m} size="xs" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-white">
                          {m.fullName}
                        </p>
                        <p className="font-mono text-[10px] text-slate-400">
                          @{m.username} · 🔥 {m.streak}d
                        </p>
                      </div>
                    </button>

                    {selected && (
                      <label className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#081020] px-2 py-1 shrink-0">
                        <input
                          type="number"
                          min={1}
                          max={500}
                          value={count}
                          onChange={(e) =>
                            setPerMemberCounts((prev) => ({
                              ...prev,
                              [m.id]: Math.max(1, Number(e.target.value) || 1),
                            }))
                          }
                          aria-label={`${m.fullName} question count`}
                          className="w-12 bg-transparent text-right font-mono text-xs font-bold tabular-nums text-blue-300 focus:outline-none"
                        />
                        <span className="text-[10px] text-slate-400">Qs</span>
                      </label>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Assignment Details & Image Upload */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-300">
                2. Assignment Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Daily Current Affairs & Science Drill #14"
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#081020] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300">
                Assignment Date (25h active cycle)
              </label>
              <input
                type="date"
                value={assignedDate}
                onChange={(e) => setAssignedDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#081020] px-3.5 py-2.5 font-mono text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-300">
                Optional Instructions
              </label>
              <textarea
                rows={2}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Add solving instructions, topic focus, or deadline guidance..."
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#081020] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Question Sheet Image Upload (JPG, JPEG, PNG, WebP Only) */}
          <div
            onDragOver={(e) => {
              if (e.dataTransfer?.types?.includes('Files')) e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer?.files?.[0];
              if (f && f.type.startsWith('image/')) {
                void uploadBuilderImageFile(f);
              }
            }}
            className="rounded-xl border border-slate-700/60 bg-[#091326] p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-white">
                  3. Question Sheet Image (Click, Drop, or Paste)
                </p>
                <p className="text-[11px] text-slate-400">
                  JPG, JPEG, PNG, and WebP only · Compressed automatically to private storage ({settings.maxImageSizeMb} MB max).
                </p>
              </div>
              <label className="inline-flex items-center gap-2 rounded-lg border border-blue-500/40 bg-blue-500/15 px-3.5 py-2 text-xs font-semibold text-blue-300 hover:bg-blue-500/25 cursor-pointer">
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ImagePlus className="h-4 w-4" />
                )}
                <span>{draftImageUrl ? 'Replace Image' : 'Upload Image'}</span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  onChange={handleBuilderImageChange}
                  className="hidden"
                />
              </label>
            </div>

            {(uploading || uploadProgress > 0) && (
              <div className="mt-3 space-y-1">
                <div className="flex justify-between font-mono text-[10px] text-slate-400">
                  <span>{uploading ? 'Compressing & Uploading...' : 'Ready'}</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    style={{ width: `${uploadProgress}%` }}
                    className="h-full bg-gradient-to-r from-blue-600 to-cyan-400 transition-all"
                  />
                </div>
              </div>
            )}

            {draftImageUrl && (
              <div className="mt-3 flex items-start gap-3">
                <img
                  src={draftImageUrl}
                  alt="Assignment preview"
                  referrerPolicy="no-referrer"
                  onClick={() =>
                    setLightbox({
                      src: draftImageUrl,
                      title: title || 'Draft Assignment Image',
                    })
                  }
                  className="h-28 w-40 cursor-zoom-in rounded-lg border border-slate-700 object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    setDraftImagePath(null);
                    setDraftImageUrl(null);
                    setUploadProgress(0);
                  }}
                  className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
                >
                  Remove Image
                </button>
              </div>
            )}
          </div>

          {builderError && (
            <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-300">
              {builderError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-400">
              Publishing creates assignments in <span className="font-semibold text-amber-300">Not yet issued</span> state so you can review before clicking <span className="font-semibold text-white">MARK QUESTIONS AS GIVEN</span>.
            </p>
            <button
              type="submit"
              disabled={publishing || uploading}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {publishing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ClipboardCheck className="h-4 w-4" />
              )}
              <span>
                Publish Assignment{selectedMemberIds.length > 1 ? `s (${selectedMemberIds.length})` : ''}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* FILTER BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'not_issued', label: 'Not yet issued' },
              { id: 'issued', label: 'Issued' },
              { id: 'in_progress', label: 'In progress' },
              { id: 'submitted', label: 'Submitted' },
              { id: 'reviewed', label: 'Reviewed' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === f.id
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-700/60 bg-[#0d1931] text-slate-300 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {isAdmin && (
          <select
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value)}
            className="rounded-xl border border-slate-700 bg-[#0d1931] px-3 py-1.5 text-xs text-white focus:border-blue-500 focus:outline-none"
          >
            <option value="all">All Members</option>
            {assignableMembers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName} (@{m.username})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* ASSIGNMENT CARDS */}
      {visibleAssignments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700/70 bg-[#0d1931]/60 p-10 text-center">
          <ClipboardCheck className="mx-auto h-9 w-9 text-slate-500" />
          <p className="mt-2 text-sm font-semibold text-white">
            No assignments match this filter
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {isAdmin
              ? 'Use the Assignment Builder above to assign independent question sets.'
              : 'Your daily question assignments from Admin will appear right here.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {visibleAssignments.map((a) => {
            const member = users.find((u) => u.id === a.userId);
            const statusInfo = AssignmentStatusLabel(a.status);
            const sub = submissions.find((s) => s.assignmentId === a.id);
            const timeRemainingMs = Math.max(0, a.dueAt - now);
            const isEditingThis = editingId === a.id;

            return (
              <div
                key={a.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-700/50 bg-[#101e38] p-5"
              >
                {isEditingThis ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-white">
                        Edit Assignment Before Issuance
                      </h4>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="text-xs text-slate-400 hover:text-white cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-[#081020] px-3 py-2 text-sm text-white"
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="block text-xs text-slate-400">
                        Questions
                        <input
                          type="number"
                          min={1}
                          value={editCount}
                          onChange={(e) =>
                            setEditCount(Math.max(1, Number(e.target.value) || 1))
                          }
                          className="mt-1 w-full rounded-xl border border-slate-700 bg-[#081020] px-3 py-1.5 font-mono text-sm text-white"
                        />
                      </label>
                      <label className="block text-xs text-slate-400">
                        Date
                        <input
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-700 bg-[#081020] px-3 py-1.5 font-mono text-sm text-white"
                        />
                      </label>
                    </div>
                    <textarea
                      rows={2}
                      value={editInstructions}
                      onChange={(e) => setEditInstructions(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-[#081020] px-3 py-2 text-xs text-white"
                    />
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-500/15 px-3 py-1.5 text-xs font-semibold text-blue-300 cursor-pointer">
                        <ImagePlus className="h-3.5 w-3.5" />
                        <span>
                          {editUploadPct > 0 && editUploadPct < 100
                            ? `${editUploadPct}%`
                            : 'Change Image'}
                        </span>
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                          onChange={handleEditImageChange}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={async () => {
                          await onUpdateAssignmentBeforeIssue(a.id, {
                            title: editTitle.trim() || a.title,
                            questionCount: editCount,
                            assignedDate: editDate || a.assignedDate,
                            instructions: editInstructions.trim(),
                            imagePath: editImagePath,
                            imageUrl: editImageUrl,
                          });
                          setEditingId(null);
                        }}
                        className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-blue-500 cursor-pointer"
                      >
                        Save Corrections
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ConnectAvatar user={member} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-white">
                              {a.title}
                            </p>
                            <p className="font-mono text-[11px] tabular-nums text-slate-400">
                              {member?.fullName || 'Member'} · {a.questionCount} Qs ·{' '}
                              {formatShortDate(a.assignedDate)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`h-2 w-2 rounded-full ${statusInfo.dotClass}`}
                          />
                          <span
                            className={`text-xs font-semibold ${statusInfo.textClass}`}
                          >
                            {statusInfo.label}
                          </span>
                        </div>
                      </div>

                      {a.instructions && (
                        <p className="mt-3 rounded-xl border border-slate-700/40 bg-[#0b162c] px-3.5 py-2.5 text-xs leading-relaxed text-slate-300">
                          {a.instructions}
                        </p>
                      )}

                      {a.imageUrl && (
                        <div className="group relative mt-3 overflow-hidden rounded-xl border border-slate-700/60 bg-[#081020]">
                          <img
                            src={a.imageUrl}
                            alt={a.title}
                            referrerPolicy="no-referrer"
                            onClick={() =>
                              setLightbox({
                                src: a.imageUrl!,
                                title: `${a.title} (${a.questionCount} Qs)`,
                              })
                            }
                            className="max-h-60 w-full cursor-zoom-in object-contain"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setLightbox({
                                src: a.imageUrl!,
                                title: `${a.title} (${a.questionCount} Qs)`,
                              })
                            }
                            className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-lg bg-[#070f20]/85 px-2.5 py-1.5 text-[11px] font-semibold text-white border border-slate-600/60 hover:border-blue-400 cursor-pointer"
                          >
                            <ZoomIn className="h-3.5 w-3.5 text-blue-400" />
                            <span>Zoom Sheet</span>
                          </button>
                        </div>
                      )}

                      {/* Metadata Bar */}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-700/40 pt-3 font-mono text-[11px] tabular-nums text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-amber-400" />
                          <span>
                            {a.status === 'submitted' || a.status === 'reviewed'
                              ? 'Window closed on submit'
                              : timeRemainingMs > 0
                                ? `${formatCountdownHms(timeRemainingMs)} left (25h window)`
                                : '25h window elapsed'}
                          </span>
                        </span>

                        {a.rewardTxId ? (
                          <span className="text-emerald-400">
                            Completed · +{a.xpAwarded} XP · +{a.streakDelta}d Streak · +{a.questionCount} Qs
                          </span>
                        ) : (
                          a.issuedAt && (
                            <span className="text-amber-300">
                              Issued · Rewards unlock on completion
                            </span>
                          )
                        )}
                      </div>
                    </div>

                    {/* ADMIN ACTION AREA */}
                    {isAdmin && (
                      <div className="mt-4 space-y-3 border-t border-slate-700/50 pt-4">
                        {a.status === 'not_issued' && (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setConfirmGiveAssignment(a)}
                              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-4 py-2.5 text-xs font-bold tracking-wide text-white hover:opacity-95 cursor-pointer whitespace-nowrap"
                            >
                              <Sparkles className="h-4 w-4" />
                              <span>MARK QUESTIONS AS GIVEN</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditing(a)}
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-[#0b162c] px-3 py-2.5 text-xs font-semibold text-slate-200 hover:border-blue-500/50 cursor-pointer"
                              title="Edit before issuing"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDeleteUnissuedAssignment(a.id)}
                              className="inline-flex items-center rounded-xl border border-slate-700 bg-[#0b162c] p-2.5 text-slate-400 hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
                              title="Delete draft assignment"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}

                        {(a.status === 'issued' || a.status === 'in_progress') && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-500/25 bg-[#091426] p-3">
                            <span className="text-xs text-slate-300">
                              Awaiting completion — unlocks XP, Streak, Report Card &amp; 100% of 1 Daily Quest day.
                            </span>
                            <button
                              type="button"
                              disabled={completingId === a.id}
                              onClick={async () => {
                                setCompletingId(a.id);
                                try {
                                  await onAdminCompleteAssignment(a.id);
                                } finally {
                                  setCompletingId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                            >
                              {completingId === a.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              )}
                              <span>Mark Completed &amp; Award</span>
                            </button>
                          </div>
                        )}

                        {sub && (
                          <div className="rounded-xl border border-emerald-500/25 bg-[#091426] p-3.5 space-y-2.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-emerald-300">
                                Member Submission
                              </span>
                              <span className="font-mono text-[10px] text-slate-400">
                                {formatShortDate(sub.createdAt)}
                              </span>
                            </div>
                            {sub.answerText && (
                              <p className="text-xs leading-relaxed text-slate-200 whitespace-pre-wrap">
                                {sub.answerText}
                              </p>
                            )}
                            {sub.imageUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  setLightbox({
                                    src: sub.imageUrl!,
                                    title: `${member?.fullName || 'Member'} Answer Image`,
                                  })
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-500/15 px-3 py-1.5 text-xs font-semibold text-blue-300 hover:bg-blue-500/25 cursor-pointer"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>View Submitted Image</span>
                              </button>
                            )}

                            {a.status === 'submitted' ? (
                              <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                                <input
                                  type="text"
                                  value={reviewTextBySubId[sub.id] || ''}
                                  onChange={(e) =>
                                    setReviewTextBySubId((prev) => ({
                                      ...prev,
                                      [sub.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Optional admin feedback..."
                                  className="flex-1 rounded-lg border border-slate-700 bg-[#070f20] px-3 py-1.5 text-xs text-white"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    void onAdminReviewSubmission(
                                      sub.id,
                                      a.id,
                                      reviewTextBySubId[sub.id] || 'Reviewed by Admin.'
                                    )
                                  }
                                  className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer whitespace-nowrap"
                                >
                                  Mark Reviewed
                                </button>
                              </div>
                            ) : (
                              sub.adminFeedback && (
                                <p className="border-t border-slate-700/50 pt-2 text-xs text-slate-300">
                                  <span className="font-semibold text-blue-300">
                                    Feedback:{' '}
                                  </span>
                                  {sub.adminFeedback}
                                </p>
                              )
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* MEMBER ACTION AREA */}
                    {!isAdmin && a.userId === currentUser.id && (
                      <div className="mt-4 space-y-3 border-t border-slate-700/50 pt-4">
                        {a.status === 'not_issued' && (
                          <p className="text-xs text-amber-300">
                            Scheduled by Admin — awaiting official issuance.
                          </p>
                        )}

                        {(a.status === 'issued' || a.status === 'in_progress') && (
                          <div className="space-y-3">
                            <div className="flex flex-wrap gap-2">
                              {a.status === 'issued' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void onMemberUpdateStatus(a.id, 'in_progress')
                                  }
                                  className="rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
                                >
                                  Mark In Progress
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  if (activeSubmitAssignmentId === a.id) {
                                    setActiveSubmitAssignmentId(null);
                                  } else {
                                    setActiveSubmitAssignmentId(a.id);
                                    setAnswerText(sub?.answerText || '');
                                    setAnswerImgPath(sub?.imagePath || null);
                                    setAnswerImgUrl(sub?.imageUrl || null);
                                    setAnswerError('');
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                              >
                                <Send className="h-3.5 w-3.5" />
                                <span>
                                  {activeSubmitAssignmentId === a.id
                                    ? 'Close Answer Form'
                                    : 'Submit Answers'}
                                </span>
                              </button>
                            </div>

                            {activeSubmitAssignmentId === a.id && (
                              <div
                                onDragOver={(e) => {
                                  if (e.dataTransfer?.types?.includes('Files'))
                                    e.preventDefault();
                                }}
                                onDrop={(e) => {
                                  e.preventDefault();
                                  const f = e.dataTransfer?.files?.[0];
                                  if (f && f.type.startsWith('image/')) {
                                    void uploadAnswerImageFile(f);
                                  }
                                }}
                                className="space-y-3 rounded-xl border border-blue-500/30 bg-[#091326] p-3.5"
                              >
                                <textarea
                                  rows={3}
                                  value={answerText}
                                  onChange={(e) => setAnswerText(e.target.value)}
                                  onPaste={(e) => {
                                    const items = e.clipboardData?.items;
                                    if (!items) return;
                                    for (let i = 0; i < items.length; i += 1) {
                                      if (
                                        items[i].kind === 'file' &&
                                        items[i].type.startsWith('image/')
                                      ) {
                                        const f = items[i].getAsFile();
                                        if (f) {
                                          e.preventDefault();
                                          void uploadAnswerImageFile(f);
                                          break;
                                        }
                                      }
                                    }
                                  }}
                                  placeholder="Type your answers, or paste / drop a solution photo..."
                                  className="w-full rounded-xl border border-slate-700 bg-[#070f20] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                                />
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0b162c] px-3 py-1.5 text-xs font-semibold text-blue-300 hover:border-blue-500/50 cursor-pointer">
                                    <ImagePlus className="h-3.5 w-3.5" />
                                    <span>
                                      {answerUploadPct > 0 && answerUploadPct < 100
                                        ? `Uploading ${answerUploadPct}%`
                                        : 'Attach Solution Image (JPG/PNG/WebP)'}
                                    </span>
                                    <input
                                      type="file"
                                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                                      onChange={handleAnswerImageChange}
                                      className="hidden"
                                    />
                                  </label>

                                  <button
                                    type="button"
                                    disabled={submittingAnswer}
                                    onClick={async () => {
                                      if (!answerText.trim() && !answerImgUrl) {
                                        setAnswerError(
                                          'Provide written answers or attach an image.'
                                        );
                                        return;
                                      }
                                      setSubmittingAnswer(true);
                                      try {
                                        await onMemberSubmitAnswer(
                                          a.id,
                                          answerText.trim(),
                                          answerImgPath,
                                          answerImgUrl
                                        );
                                        setActiveSubmitAssignmentId(null);
                                        setAnswerText('');
                                        setAnswerImgPath(null);
                                        setAnswerImgUrl(null);
                                        setAnswerUploadPct(0);
                                      } finally {
                                        setSubmittingAnswer(false);
                                      }
                                    }}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
                                  >
                                    {submittingAnswer ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                    )}
                                    <span>Submit Assignment</span>
                                  </button>
                                </div>
                                {answerImgUrl && (
                                  <img
                                    src={answerImgUrl}
                                    alt="Answer attachment"
                                    referrerPolicy="no-referrer"
                                    className="h-24 rounded-lg border border-slate-700 object-cover"
                                  />
                                )}
                                {answerError && (
                                  <p className="text-xs text-rose-300">{answerError}</p>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {(a.status === 'submitted' || a.status === 'reviewed') &&
                          sub && (
                            <div className="rounded-xl border border-emerald-500/25 bg-[#091426] p-3 text-xs text-slate-300 space-y-1.5">
                              <p className="font-semibold text-emerald-400">
                                Your answer was submitted
                                {a.status === 'reviewed' ? ' & reviewed' : ''}.
                              </p>
                              {sub.answerText && <p>{sub.answerText}</p>}
                              {sub.adminFeedback && (
                                <p className="border-t border-slate-700/50 pt-1.5 text-blue-300">
                                  Admin Feedback: {sub.adminFeedback}
                                </p>
                              )}
                            </div>
                          )}
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* CONFIRMATION MODAL: MARK QUESTIONS AS GIVEN */}
      {confirmGiveAssignment && confirmRewardPreview && (
        <div
          onClick={() => !markingGiven && setConfirmGiveAssignment(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-blue-500/35 bg-[#0e1b35] p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-emerald-500/15 p-2.5 text-emerald-400">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  Confirm: MARK QUESTIONS AS GIVEN
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  Issues <span className="font-semibold text-white">{confirmGiveAssignment.title}</span> to{' '}
                  <span className="font-semibold text-blue-300">
                    {confirmRewardPreview.target.fullName}
                  </span>{' '}
                  and starts the {settings.dailyWindowHours}-hour timer. Rewards below unlock ONLY after the daily questions are completed.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2 rounded-xl border border-slate-700/60 bg-[#081020] p-3.5 font-mono text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-400">Questions Studied (On Complete)</span>
                <span className="font-bold text-white">
                  +{confirmGiveAssignment.questionCount} Qs
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">DQR XP Award (On Complete)</span>
                <span className="font-bold text-blue-300">
                  +{confirmRewardPreview.rewards.xpDelta} XP
                  {confirmRewardPreview.rewards.xpFrozen ? ' (Frozen)' : ''}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">DQR Streak Update (On Complete)</span>
                <span className="font-bold text-emerald-400">
                  +{confirmRewardPreview.rewards.streakDelta}d
                  {confirmRewardPreview.rewards.streakFrozen ? ' (Frozen)' : ''}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Active Window</span>
                <span className="text-amber-300">
                  {settings.dailyWindowHours} Hours
                </span>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={markingGiven}
                onClick={() => setConfirmGiveAssignment(null)}
                className="rounded-xl border border-slate-700 bg-[#0b162c] px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={markingGiven}
                onClick={handleConfirmMarkGiven}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
              >
                {markingGiven ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                <span>Confirm &amp; Issue Questions</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <ConnectImageLightbox
        src={lightbox?.src || null}
        title={lightbox?.title}
        onClose={() => setLightbox(null)}
      />
    </div>
  );
}
