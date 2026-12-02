import { ChangeEvent, ClipboardEvent, DragEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  BellOff,
  Check,
  CheckCheck,
  Clock,
  Flag,
  Globe2,
  ImagePlus,
  Loader2,
  MessageSquarePlus,
  Reply,
  Send,
  Shield,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  ConnectConversation,
  ConnectMessage,
  ConnectStateBundle,
  DqrUser,
} from '../../types';
import { uploadConnectImage } from '../../lib/connectSupabase';
import {
  CONNECT_GLOBAL_CONVERSATION_ID,
  formatExpiryRemaining,
  formatShortTime,
  getUnreadCountForConversation,
  isBlockedBetween,
} from '../../utils/connectHelpers';
import { ConnectAvatar, ConnectImageLightbox } from './ConnectSharedUi';

interface ConnectChatsViewProps {
  currentUser: DqrUser;
  users: DqrUser[];
  state: ConnectStateBundle;
  initialConversationId?: string | null;
  onStartDirectChat: (targetUserId: string) => Promise<string | null>;
  onSendMessage: (payload: {
    conversationId: string;
    body: string;
    replyToId: string | null;
    imagePath: string | null;
    imageUrl: string | null;
    imageWidth?: number | null;
    imageHeight?: number | null;
    imageSizeBytes?: number | null;
  }) => Promise<string | null>;
  onMarkConversationRead: (conversationId: string) => Promise<void>;
  onToggleMuteConversation: (conversationId: string) => Promise<void>;
  onToggleBlockUser: (targetUserId: string) => Promise<void>;
  onReportMessage: (msg: ConnectMessage, reason: string) => Promise<void>;
  onAdminDeleteMessage: (msg: ConnectMessage) => Promise<void>;
  onAdminClearConversation: (conversationId: string) => Promise<void>;
  onAdminToggleGlobalMember: (
    userId: string,
    remove: boolean
  ) => Promise<void>;
}

export function ConnectChatsView({
  currentUser,
  users,
  state,
  initialConversationId,
  onStartDirectChat,
  onSendMessage,
  onMarkConversationRead,
  onToggleMuteConversation,
  onToggleBlockUser,
  onReportMessage,
  onAdminDeleteMessage,
  onAdminClearConversation,
  onAdminToggleGlobalMember,
}: ConnectChatsViewProps) {
  const isAdmin = currentUser.role === 'admin';
  const [now, setNow] = useState(() => Date.now());
  const [activeConvId, setActiveConvId] = useState<string>(
    initialConversationId || CONNECT_GLOBAL_CONVERSATION_ID
  );
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [chatSearch, setChatSearch] = useState('');
  const [messageText, setMessageText] = useState('');
  const [replyTo, setReplyTo] = useState<ConnectMessage | null>(null);

  // Staged image preview before sending
  const [stagedImage, setStagedImage] = useState<{
    imagePath: string | null;
    imageUrl: string;
    width: number;
    height: number;
    sizeBytes: number;
  } | null>(null);
  const [uploadPct, setUploadPct] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState('');
  const [autoSendImages, setAutoSendImages] = useState(true);
  const [isDraggingImg, setIsDraggingImg] = useState(false);

  // Report modal & Group member drawer & Lightbox
  const [reportingMsg, setReportingMsg] = useState<ConnectMessage | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [groupPanelOpen, setGroupPanelOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{ src: string; title: string } | null>(
    null
  );

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const initialReadAtRef = useRef<Record<string, number>>({});

  useEffect(() => {
    if (initialConversationId) {
      setActiveConvId(initialConversationId);
    }
  }, [initialConversationId]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const visibleConversations = useMemo(() => {
    return state.conversations
      .filter((conv) => {
        if (isAdmin) return true;
        return state.participants.some(
          (p) =>
            p.conversationId === conv.id &&
            p.userId === currentUser.id &&
            !p.removedAt
        );
      })
      .filter((conv) => {
        if (!chatSearch.trim()) return true;
        const q = chatSearch.trim().toLowerCase();
        if ((conv.title || '').toLowerCase().includes(q)) return true;
        const peer = state.participants
          .filter(
            (p) => p.conversationId === conv.id && p.userId !== currentUser.id
          )
          .map((p) => users.find((u) => u.id === p.userId))
          .find(Boolean);
        return (
          peer?.fullName.toLowerCase().includes(q) ||
          peer?.username.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.type === 'global_group' && b.type !== 'global_group') return -1;
        if (b.type === 'global_group' && a.type !== 'global_group') return 1;
        return (b.lastMessageAt || b.createdAt) - (a.lastMessageAt || a.createdAt);
      });
  }, [state.conversations, state.participants, isAdmin, currentUser.id, chatSearch, users]);

  const activeConv: ConnectConversation | undefined =
    state.conversations.find((c) => c.id === activeConvId) ||
    visibleConversations[0];

  useEffect(() => {
    if (activeConv) {
      if (initialReadAtRef.current[activeConv.id] === undefined) {
        const currentPart = state.participants.find(
          (p) =>
            p.conversationId === activeConv.id && p.userId === currentUser.id
        );
        initialReadAtRef.current[activeConv.id] = currentPart?.lastReadAt || 0;
      }
      void onMarkConversationRead(activeConv.id);
    }
  }, [activeConv?.id, onMarkConversationRead, state.participants, currentUser.id]);

  const activeParticipantRecord = useMemo(
    () =>
      activeConv
        ? state.participants.find(
            (p) =>
              p.conversationId === activeConv.id &&
              p.userId === currentUser.id
          )
        : undefined,
    [activeConv, state.participants, currentUser.id]
  );

  const peerUser = useMemo(() => {
    if (!activeConv || activeConv.type === 'global_group') return null;
    const otherPart = state.participants.find(
      (p) => p.conversationId === activeConv.id && p.userId !== currentUser.id
    );
    return otherPart
      ? users.find((u) => u.id === otherPart.userId) || null
      : null;
  }, [activeConv, state.participants, currentUser.id, users]);

  const isPairBlocked = useMemo(() => {
    if (!peerUser) return false;
    return isBlockedBetween(state.blocks, currentUser.id, peerUser.id);
  }, [peerUser, state.blocks, currentUser.id]);

  const iBlockedPeer = useMemo(() => {
    if (!peerUser) return false;
    return state.blocks.some(
      (b) => b.blockerId === currentUser.id && b.blockedId === peerUser.id
    );
  }, [peerUser, state.blocks, currentUser.id]);

  const activeMessages = useMemo(() => {
    if (!activeConv) return [];
    return state.messages
      .filter(
        (m) =>
          m.conversationId === activeConv.id &&
          !m.deletedAt &&
          m.expiresAt > now
      )
      .sort((a, b) => a.createdAt - b.createdAt);
  }, [activeConv, state.messages, now]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages.length, activeConv?.id]);

  const processChatImageFile = async (file: File) => {
    if (!activeConv) return;
    setChatError('');
    setUploading(true);
    setUploadPct(6);
    try {
      const res = await uploadConnectImage(
        file,
        'chats',
        state.settings.maxImageSizeMb,
        setUploadPct
      );
      if (
        autoSendImages &&
        !activeParticipantRecord?.removedAt &&
        !isPairBlocked
      ) {
        setSending(true);
        const err = await onSendMessage({
          conversationId: activeConv.id,
          body: messageText.trim(),
          replyToId: replyTo?.id || null,
          imagePath: res.imagePath,
          imageUrl: res.imageUrl,
          imageWidth: res.width,
          imageHeight: res.height,
          imageSizeBytes: res.sizeBytes,
        });
        setSending(false);
        if (err) {
          setChatError(err);
          setStagedImage({
            imagePath: res.imagePath,
            imageUrl: res.imageUrl,
            width: res.width,
            height: res.height,
            sizeBytes: res.sizeBytes,
          });
        } else {
          setMessageText('');
          setReplyTo(null);
          setStagedImage(null);
          setUploadPct(0);
        }
      } else {
        setStagedImage({
          imagePath: res.imagePath,
          imageUrl: res.imageUrl,
          width: res.width,
          height: res.height,
          sizeBytes: res.sizeBytes,
        });
      }
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : 'Image upload failed.'
      );
      setUploadPct(0);
    } finally {
      setUploading(false);
    }
  };

  const handleImagePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processChatImageFile(file);
  };

  const handleComposerPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) {
          e.preventDefault();
          void processChatImageFile(f);
          break;
        }
      }
    }
  };

  const handleThreadDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingImg(false);
    const f = e.dataTransfer?.files?.[0];
    if (f && f.type.startsWith('image/')) {
      void processChatImageFile(f);
    }
  };

  const handleSendSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeConv || sending || uploading) return;
    setChatError('');

    const cleanBody = messageText.trim();
    if (!cleanBody && !stagedImage) return;

    if (activeParticipantRecord?.removedAt) {
      setChatError('You were removed from this group by Admin.');
      return;
    }

    if (isPairBlocked) {
      setChatError('Cannot send messages while a block is active between members.');
      return;
    }

    setSending(true);
    try {
      const err = await onSendMessage({
        conversationId: activeConv.id,
        body: cleanBody,
        replyToId: replyTo?.id || null,
        imagePath: stagedImage?.imagePath || null,
        imageUrl: stagedImage?.imageUrl || null,
        imageWidth: stagedImage?.width || null,
        imageHeight: stagedImage?.height || null,
        imageSizeBytes: stagedImage?.sizeBytes || null,
      });
      if (err) {
        setChatError(err);
      } else {
        setMessageText('');
        setReplyTo(null);
        setStagedImage(null);
        setUploadPct(0);
      }
    } finally {
      setSending(false);
    }
  };

  const globalParticipants = useMemo(
    () =>
      users.map((u) => {
        const part = state.participants.find(
          (p) =>
            p.conversationId === CONNECT_GLOBAL_CONVERSATION_ID &&
            p.userId === u.id
        );
        return {
          user: u,
          removed: Boolean(part?.removedAt),
        };
      }),
    [users, state.participants]
  );

  const resolveConvLabel = (conv: ConnectConversation) => {
    if (conv.type === 'global_group') {
      return {
        name: conv.title || 'DQR GLOBAL COMMUNITY',
        sub: `${globalParticipants.filter((g) => !g.removed).length} members`,
        user: null,
        isGlobal: true,
      };
    }
    const participants = state.participants.filter(
      (p) => p.conversationId === conv.id
    );
    const other =
      participants
        .filter((p) => p.userId !== currentUser.id)
        .map((p) => users.find((u) => u.id === p.userId))
        .find(Boolean) ||
      participants.map((p) => users.find((u) => u.id === p.userId)).find(Boolean) ||
      null;

    if (isAdmin && !participants.some((p) => p.userId === currentUser.id)) {
      const pairNames = participants
        .map((p) => users.find((u) => u.id === p.userId)?.fullName || 'Member')
        .join(' ↔ ');
      return {
        name: pairNames || 'Member Conversation',
        sub: 'Admin inspection view',
        user: other,
        isGlobal: false,
      };
    }

    return {
      name: other?.fullName || 'Direct Message',
      sub:
        conv.type === 'admin_dm'
          ? 'Admin Channel'
          : `@${other?.username || 'member'}`,
      user: other,
      isGlobal: false,
    };
  };

  const otherPeerLastReadAt = useMemo(() => {
    if (!activeConv || activeConv.type === 'global_group') return 0;
    const otherPart = state.participants.find(
      (p) => p.conversationId === activeConv.id && p.userId !== currentUser.id
    );
    return otherPart?.lastReadAt || 0;
  }, [activeConv, state.participants, currentUser.id]);

  return (
    <div className="grid h-[76vh] min-h-[560px] overflow-hidden rounded-2xl border border-slate-700/50 bg-[#0d1931] lg:grid-cols-12">
      {/* LEFT CONVERSATION LIST */}
      <div className="flex flex-col border-b border-slate-700/50 bg-[#0b152a] lg:col-span-4 lg:border-r lg:border-b-0">
        <div className="border-b border-slate-700/50 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">Connect Chats</h2>
              <p className="text-[11px] text-slate-400">
                Auto-deletes after {state.settings.messageExpirationHours}h
              </p>
            </div>
            <button
              type="button"
              onClick={() => setNewChatOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer whitespace-nowrap"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              <span>New Chat</span>
            </button>
          </div>

          <input
            type="search"
            value={chatSearch}
            onChange={(e) => setChatSearch(e.target.value)}
            placeholder="Search conversations or members..."
            className="w-full rounded-xl border border-slate-700 bg-[#070f20] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />

          {newChatOpen && (
            <div className="max-h-52 space-y-1 overflow-y-auto rounded-xl border border-blue-500/30 bg-[#081020] p-2">
              <p className="px-2 py-1 text-[10px] font-semibold tracking-wider text-blue-400 uppercase">
                Start Private Chat
              </p>
              {users
                .filter((u) => u.id !== currentUser.id)
                .map((u) => {
                  const blocked = isBlockedBetween(
                    state.blocks,
                    currentUser.id,
                    u.id
                  );
                  return (
                    <button
                      key={u.id}
                      type="button"
                      disabled={blocked}
                      onClick={async () => {
                        const convId = await onStartDirectChat(u.id);
                        if (convId) {
                          setActiveConvId(convId);
                          setNewChatOpen(false);
                        }
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-blue-500/15 disabled:opacity-45 cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <ConnectAvatar user={u} size="xs" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-white">
                            {u.fullName}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {u.role === 'admin' ? 'Admin' : `@${u.username}`}
                          </p>
                        </div>
                      </div>
                      {blocked && (
                        <span className="text-[10px] text-rose-400">Blocked</span>
                      )}
                    </button>
                  );
                })}
            </div>
          )}
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto p-2">
          {visibleConversations.map((conv) => {
            const meta = resolveConvLabel(conv);
            const unread = getUnreadCountForConversation(
              conv.id,
              currentUser.id,
              state.participants,
              state.messages,
              now
            );
            const isSelected = activeConv?.id === conv.id;
            const part = state.participants.find(
              (p) =>
                p.conversationId === conv.id && p.userId === currentUser.id
            );

            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => setActiveConvId(conv.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'border border-blue-500/50 bg-blue-600/20'
                    : 'border border-transparent hover:bg-slate-800/40'
                }`}
              >
                {meta.isGlobal ? (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-blue-400/40 bg-gradient-to-br from-blue-600 to-cyan-500 text-white">
                    <Globe2 className="h-5 w-5" />
                  </div>
                ) : (
                  <ConnectAvatar user={meta.user} size="md" />
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <p className="truncate text-xs font-bold text-white">
                      {meta.name}
                    </p>
                    {conv.lastMessageAt && (
                      <span className="font-mono text-[10px] tabular-nums text-slate-400 shrink-0">
                        {formatShortTime(conv.lastMessageAt)}
                      </span>
                    )}
                  </div>

                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <p className="truncate text-[11px] text-slate-400">
                      {conv.lastMessagePreview || meta.sub}
                    </p>
                    <div className="flex items-center gap-1 shrink-0">
                      {part?.muted && (
                        <BellOff className="h-3 w-3 text-slate-500" />
                      )}
                      {unread > 0 && (
                        <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-500 px-1 font-mono text-[10px] font-bold text-white">
                          {unread}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* RIGHT ACTIVE THREAD */}
      <div
        onDragOver={(e) => {
          if (activeConv && e.dataTransfer?.types?.includes('Files')) {
            e.preventDefault();
            setIsDraggingImg(true);
          }
        }}
        onDragLeave={() => setIsDraggingImg(false)}
        onDrop={handleThreadDrop}
        className={`relative flex flex-col bg-[#081122] lg:col-span-8 min-h-0 ${
          isDraggingImg ? 'ring-2 ring-inset ring-blue-400' : ''
        }`}
      >
        {isDraggingImg && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-blue-950/70 backdrop-blur-xs">
            <div className="rounded-2xl border border-blue-400 bg-[#0d1931] px-6 py-4 text-center shadow-2xl">
              <ImagePlus className="mx-auto h-7 w-7 text-blue-300" />
              <p className="mt-2 text-sm font-bold text-white">
                Drop JPG, PNG, or WebP Photo to Send
              </p>
            </div>
          </div>
        )}
        {!activeConv ? (
          <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-slate-400">
            Select a conversation or click New Chat to begin.
          </div>
        ) : (
          <>
            {/* Thread Header */}
            {(() => {
              const headerMeta = resolveConvLabel(activeConv);
              return (
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700/50 bg-[#0d1931] px-4 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {headerMeta.isGlobal ? (
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-cyan-500 text-white">
                        <Globe2 className="h-4 w-4" />
                      </div>
                    ) : (
                      <ConnectAvatar user={headerMeta.user} size="sm" />
                    )}
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-white">
                        {headerMeta.name}
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        {headerMeta.sub} · Messages auto-expire in{' '}
                        {state.settings.messageExpirationHours}h
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {activeConv.type === 'global_group' && (
                      <button
                        type="button"
                        onClick={() => setGroupPanelOpen((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0b162c] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-blue-500/50 cursor-pointer"
                      >
                        <Users className="h-3.5 w-3.5 text-blue-400" />
                        <span>Members</span>
                      </button>
                    )}

                    {activeParticipantRecord && (
                      <button
                        type="button"
                        onClick={() =>
                          void onToggleMuteConversation(activeConv.id)
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                          activeParticipantRecord.muted
                            ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                            : 'border-slate-700 bg-[#0b162c] text-slate-300 hover:text-white'
                        }`}
                      >
                        <BellOff className="h-3.5 w-3.5" />
                        <span>
                          {activeParticipantRecord.muted ? 'Muted' : 'Mute'}
                        </span>
                      </button>
                    )}

                    {peerUser && (
                      <button
                        type="button"
                        onClick={() => void onToggleBlockUser(peerUser.id)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                          iBlockedPeer
                            ? 'border-rose-500/50 bg-rose-500/20 text-rose-200'
                            : 'border-slate-700 bg-[#0b162c] text-slate-300 hover:border-rose-500/40 hover:text-rose-300'
                        }`}
                      >
                        <Ban className="h-3.5 w-3.5" />
                        <span>{iBlockedPeer ? 'Unblock' : 'Block'}</span>
                      </button>
                    )}

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() =>
                          void onAdminClearConversation(activeConv.id)
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/25 cursor-pointer"
                        title="Admin: Clear all messages and images"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Clear Chat</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Global Community Member List Drawer */}
            {groupPanelOpen && activeConv.type === 'global_group' && (
              <div className="border-b border-slate-700/50 bg-[#0a1428] p-3.5 max-h-48 overflow-y-auto">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-bold text-white">
                    DQR GLOBAL COMMUNITY Roster
                  </p>
                  <span className="font-mono text-[11px] text-slate-400">
                    All active DQR members auto-enrolled
                  </span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                  {globalParticipants.map(({ user, removed }) => (
                    <div
                      key={user.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-700/50 bg-[#0d1931] px-2.5 py-1.5"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <ConnectAvatar user={user} size="xs" />
                        <span
                          className={`truncate text-xs font-medium ${
                            removed ? 'text-slate-500 line-through' : 'text-white'
                          }`}
                        >
                          {user.fullName}
                        </span>
                      </div>
                      {isAdmin && user.id !== currentUser.id && (
                        <button
                          type="button"
                          onClick={() =>
                            void onAdminToggleGlobalMember(user.id, !removed)
                          }
                          className="rounded p-1 text-slate-400 hover:text-white cursor-pointer"
                          title={
                            removed
                              ? 'Restore member to global chat'
                              : 'Remove member from global chat'
                          }
                        >
                          {removed ? (
                            <UserPlus className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <UserMinus className="h-3.5 w-3.5 text-rose-400" />
                          )}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Messages Timeline */}
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {activeMessages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <Shield className="h-8 w-8 text-blue-400/60" />
                  <p className="mt-2 text-sm font-semibold text-white">
                    No Active Messages
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-slate-400">
                    Send text or compressed JPG/PNG/WebP images. Every message expires automatically after {state.settings.messageExpirationHours} hours.
                  </p>
                </div>
              ) : (
                activeMessages.map((msg, msgIdx) => {
                  const isMine = msg.senderId === currentUser.id;
                  const convSnapshotReadAt =
                    initialReadAtRef.current[activeConv.id] || 0;
                  const firstUnreadIdx = activeMessages.findIndex(
                    (m) =>
                      m.senderId !== currentUser.id &&
                      convSnapshotReadAt > 0 &&
                      m.createdAt > convSnapshotReadAt
                  );
                  const showUnreadMarker =
                    firstUnreadIdx >= 0 && msgIdx === firstUnreadIdx;
                  const sender = users.find((u) => u.id === msg.senderId);
                  const quoted = msg.replyToId
                    ? activeMessages.find((m) => m.id === msg.replyToId)
                    : null;
                  const quotedSender = quoted
                    ? users.find((u) => u.id === quoted.senderId)
                    : null;
                  const seenByPeer =
                    isMine &&
                    activeConv.type !== 'global_group' &&
                    otherPeerLastReadAt >= msg.createdAt;

                  return (
                    <div key={msg.id} className="space-y-2">
                      {showUnreadMarker && (
                        <div className="flex items-center gap-3 py-1">
                          <div className="h-px flex-1 bg-blue-500/35" />
                          <span className="rounded-full border border-blue-400/40 bg-blue-500/15 px-3 py-0.5 font-mono text-[10px] font-bold tracking-wider text-blue-300 uppercase">
                            Unread Messages
                          </span>
                          <div className="h-px flex-1 bg-blue-500/35" />
                        </div>
                      )}
                    <div
                      className={`group flex items-end gap-2.5 ${
                        isMine ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      {!isMine && <ConnectAvatar user={sender} size="xs" />}

                      <div
                        className={`max-w-[82%] sm:max-w-[70%] rounded-2xl border px-3.5 py-2.5 ${
                          isMine
                            ? 'border-blue-500/40 bg-blue-600/20 text-white'
                            : 'border-slate-700/60 bg-[#101e38] text-slate-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[11px] font-bold text-blue-300">
                            {sender?.fullName || 'Member'}
                            {sender?.role === 'admin' && ' · Admin'}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] tabular-nums text-slate-400">
                            <Clock className="h-2.5 w-2.5 text-amber-400" />
                            <span>{formatExpiryRemaining(msg.expiresAt, now)}</span>
                          </span>
                        </div>

                        {quoted && (
                          <div className="mt-1.5 rounded-lg border-l-2 border-blue-400 bg-[#070f20]/70 px-2.5 py-1.5 text-[11px] text-slate-300">
                            <p className="font-semibold text-blue-300">
                              {quotedSender?.fullName || 'Member'}
                            </p>
                            <p className="truncate">
                              {quoted.body || '[Image]'}
                            </p>
                          </div>
                        )}

                        {msg.imageUrl && (
                          <div className="relative mt-2 inline-block overflow-hidden rounded-xl border border-slate-700/60">
                            <img
                              src={msg.imageUrl}
                              alt="Chat attachment"
                              referrerPolicy="no-referrer"
                              onClick={() =>
                                setLightbox({
                                  src: msg.imageUrl!,
                                  title: `Shared by ${sender?.fullName || 'Member'}`,
                                })
                              }
                              className="max-h-64 cursor-zoom-in object-contain"
                            />
                            {msg.imageWidth && msg.imageHeight && (
                              <span className="pointer-events-none absolute right-1.5 bottom-1.5 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[9px] tabular-nums text-slate-200">
                                {msg.imageWidth}×{msg.imageHeight}
                              </span>
                            )}
                          </div>
                        )}

                        {msg.body && (
                          <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap break-words">
                            {msg.body}
                          </p>
                        )}

                        <div className="mt-1.5 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => setReplyTo(msg)}
                              className="inline-flex items-center gap-1 text-[10px] text-slate-400 hover:text-blue-300 cursor-pointer"
                            >
                              <Reply className="h-3 w-3" />
                              <span>Reply</span>
                            </button>
                            {!isMine && (
                              <button
                                type="button"
                                onClick={() => {
                                  setReportingMsg(msg);
                                  setReportReason('');
                                }}
                                className="inline-flex items-center gap-1 text-[10px] text-slate-400 hover:text-amber-300 cursor-pointer"
                              >
                                <Flag className="h-3 w-3" />
                                <span>Report</span>
                              </button>
                            )}
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => void onAdminDeleteMessage(msg)}
                                className="inline-flex items-center gap-1 text-[10px] text-slate-400 hover:text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>Delete</span>
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-1 font-mono text-[10px] tabular-nums text-slate-400">
                            <span>{formatShortTime(msg.createdAt)}</span>
                            {isMine &&
                              (seenByPeer ? (
                                <CheckCheck className="h-3 w-3 text-blue-400" />
                              ) : (
                                <Check className="h-3 w-3 text-slate-500" />
                              ))}
                          </div>
                        </div>
                      </div>
                    </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {/* Composer Area */}
            <form
              onSubmit={handleSendSubmit}
              className="border-t border-slate-700/50 bg-[#0d1931] p-3.5 space-y-2.5"
            >
              {isPairBlocked && (
                <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  Messaging disabled because one of you has blocked the other.
                </p>
              )}

              {activeParticipantRecord?.removedAt && (
                <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  Admin removed you from DQR GLOBAL COMMUNITY.
                </p>
              )}

              {replyTo && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-blue-500/30 bg-[#081020] px-3 py-1.5 text-xs">
                  <div className="min-w-0">
                    <span className="font-semibold text-blue-300">
                      Replying to{' '}
                      {users.find((u) => u.id === replyTo.senderId)?.fullName ||
                        'Member'}
                      :
                    </span>{' '}
                    <span className="truncate text-slate-300">
                      {replyTo.body || '[Image]'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    className="text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {stagedImage && (
                <div className="flex items-center gap-3 rounded-xl border border-slate-700 bg-[#081020] p-2">
                  <img
                    src={stagedImage.imageUrl}
                    alt="Staged preview"
                    referrerPolicy="no-referrer"
                    className="h-16 w-20 rounded-lg object-cover"
                  />
                  <div className="flex-1 text-xs text-slate-300">
                    <p className="font-semibold text-white">
                      Compressed Image Ready
                    </p>
                    <p className="font-mono text-[10px] text-slate-400">
                      {stagedImage.width}×{stagedImage.height} ·{' '}
                      {Math.round(stagedImage.sizeBytes / 1024)} KB · Expires in 72h
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setStagedImage(null);
                      setUploadPct(0);
                    }}
                    className="rounded-lg p-1.5 text-slate-400 hover:text-rose-300 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {uploading && (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    style={{ width: `${uploadPct}%` }}
                    className="h-full bg-gradient-to-r from-blue-600 to-cyan-400"
                  />
                </div>
              )}

              {chatError && (
                <p className="text-xs text-rose-300">{chatError}</p>
              )}

              <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                <span>Tip: Click photo icon, paste screenshot (Ctrl+V), or drag &amp; drop an image.</span>
                <button
                  type="button"
                  onClick={() => setAutoSendImages((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-semibold cursor-pointer transition-colors ${
                    autoSendImages
                      ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                      : 'border-slate-700 bg-[#081020] text-slate-400'
                  }`}
                >
                  <Zap className="h-2.5 w-2.5" />
                  <span>{autoSendImages ? 'Instant Photo Send: ON' : 'Stage Preview Before Send'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <label
                  title="Attach JPG, JPEG, PNG, or WebP image (instant click-to-upload)"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-[#081020] text-blue-300 hover:border-blue-500/50 cursor-pointer"
                >
                  {uploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ImagePlus className="h-4 w-4" />
                  )}
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    disabled={
                      uploading ||
                      isPairBlocked ||
                      Boolean(activeParticipantRecord?.removedAt)
                    }
                    onChange={handleImagePick}
                    className="hidden"
                  />
                </label>

                <input
                  type="text"
                  value={messageText}
                  disabled={
                    isPairBlocked || Boolean(activeParticipantRecord?.removedAt)
                  }
                  onChange={(e) => setMessageText(e.target.value)}
                  onPaste={handleComposerPaste}
                  placeholder="Write a message or paste/drop a photo..."
                  className="h-10 flex-1 rounded-xl border border-slate-700 bg-[#081020] px-3.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none disabled:opacity-50"
                />

                <button
                  type="submit"
                  disabled={
                    sending ||
                    uploading ||
                    isPairBlocked ||
                    Boolean(activeParticipantRecord?.removedAt) ||
                    (!messageText.trim() && !stagedImage)
                  }
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-45 cursor-pointer"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  <span className="hidden sm:inline">Send</span>
                </button>
              </div>
            </form>
          </>
        )}
      </div>

      {/* REPORT MESSAGE MODAL */}
      {reportingMsg && (
        <div
          onClick={() => setReportingMsg(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0e1b35] p-5 space-y-4"
          >
            <h3 className="text-base font-bold text-white">
              Report Inappropriate Message
            </h3>
            <p className="rounded-xl border border-slate-700/60 bg-[#081020] p-3 text-xs text-slate-300">
              {reportingMsg.body || '[Image message]'}
            </p>
            <textarea
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Explain why you are reporting this message..."
              className="w-full rounded-xl border border-slate-700 bg-[#081020] p-3 text-xs text-white focus:border-blue-500 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportingMsg(null)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!reportReason.trim()}
                onClick={async () => {
                  await onReportMessage(reportingMsg, reportReason.trim());
                  setReportingMsg(null);
                  setReportReason('');
                }}
                className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-500 disabled:opacity-50 cursor-pointer"
              >
                Submit Report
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
