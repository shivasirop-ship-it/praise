import {
  ConnectAssignment,
  ConnectBlock,
  ConnectConversation,
  ConnectDailyQuest,
  ConnectMessage,
  ConnectMessageReport,
  ConnectParticipant,
  ConnectProgressionAudit,
  ConnectQuestDailyProgress,
  ConnectStateBundle,
  ConnectSubmission,
  DqrUser,
} from '../types';
import { loadAllStoreFromSupabase, saveStoreToSupabase, supabase } from './supabase';
import {
  CompressedConnectImage,
  CONNECT_GLOBAL_CONVERSATION_ID,
  validateAndCompressConnectImage,
} from '../utils/connectHelpers';

export const CONNECT_STORE_KEY = 'dqr_v2_connect_state';
export const CONNECT_IMAGES_BUCKET = 'connect-images';

export interface ConnectSchemaStatus {
  tablesReady: boolean;
  bucketReady: boolean;
  checkedAt: number;
}

export async function probeConnectSchemaStatus(): Promise<ConnectSchemaStatus> {
  let tablesReady = false;
  let bucketReady = false;

  try {
    const { error } = await supabase
      .from('connect_assignments')
      .select('id')
      .limit(1);
    tablesReady = !error;
  } catch {
    tablesReady = false;
  }

  try {
    const { error } = await supabase.storage
      .from(CONNECT_IMAGES_BUCKET)
      .list('healthcheck', { limit: 1 });
    bucketReady = !error;
  } catch {
    bucketReady = false;
  }

  return {
    tablesReady,
    bucketReady,
    checkedAt: Date.now(),
  };
}

export interface UploadedConnectImage {
  imagePath: string | null;
  imageUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
  bucketUsed: 'connect-images' | 'dqr-media' | 'inline';
}

export async function uploadConnectImage(
  file: File,
  folder: 'assignments' | 'submissions' | 'chats',
  maxSizeMb = 4,
  onProgress?: (pct: number) => void
): Promise<UploadedConnectImage> {
  const compressed: CompressedConnectImage =
    await validateAndCompressConnectImage(file, maxSizeMb, onProgress);

  onProgress?.(88);

  const ext = compressed.mimeType === 'image/webp' ? 'webp' : 'jpg';
  const safeBase = file.name
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 36);
  const path = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${safeBase}.${ext}`;

  // 1. Primary: Private `connect-images` bucket + authorized signed URL (72h TTL)
  try {
    const { error: uploadErr } = await supabase.storage
      .from(CONNECT_IMAGES_BUCKET)
      .upload(path, compressed.blob, {
        contentType: compressed.mimeType,
        upsert: false,
      });

    if (!uploadErr) {
      const { data: signed } = await supabase.storage
        .from(CONNECT_IMAGES_BUCKET)
        .createSignedUrl(path, 60 * 60 * 72);

      if (signed?.signedUrl) {
        onProgress?.(100);
        return {
          imagePath: path,
          imageUrl: signed.signedUrl,
          width: compressed.width,
          height: compressed.height,
          sizeBytes: compressed.sizeBytes,
          bucketUsed: 'connect-images',
        };
      }
    }
  } catch {
    // Fall through cleanly if connect-images bucket isn't provisioned yet
  }

  // 2. Fallback: Existing `dqr-media` bucket
  try {
    const fallbackPath = `connect/${path}`;
    const { error: fbErr } = await supabase.storage
      .from('dqr-media')
      .upload(fallbackPath, compressed.blob, {
        contentType: compressed.mimeType,
        upsert: true,
      });

    if (!fbErr) {
      const { data } = supabase.storage
        .from('dqr-media')
        .getPublicUrl(fallbackPath);
      if (data?.publicUrl) {
        onProgress?.(100);
        return {
          imagePath: null,
          imageUrl: data.publicUrl,
          width: compressed.width,
          height: compressed.height,
          sizeBytes: compressed.sizeBytes,
          bucketUsed: 'dqr-media',
        };
      }
    }
  } catch {
    // Fall through to lightweight compressed inline Data URL
  }

  onProgress?.(100);
  return {
    imagePath: null,
    imageUrl: compressed.dataUrl,
    width: compressed.width,
    height: compressed.height,
    sizeBytes: compressed.sizeBytes,
    bucketUsed: 'inline',
  };
}

export async function deleteConnectImagesFromStorage(
  paths: string[]
): Promise<void> {
  const cleanPaths = paths.filter((p) => Boolean(p && p.trim()));
  if (cleanPaths.length === 0) return;
  try {
    await supabase.storage.from(CONNECT_IMAGES_BUCKET).remove(cleanPaths);
  } catch {
    // Best-effort storage cleanup
  }
}

export async function saveConnectBundleToStore(
  bundle: ConnectStateBundle
): Promise<void> {
  await saveStoreToSupabase(CONNECT_STORE_KEY, bundle);
}

export async function loadConnectBundleFromStore(): Promise<ConnectStateBundle | null> {
  try {
    const { data, error } = await supabase
      .from('dqr_app_store')
      .select('payload')
      .eq('store_key', CONNECT_STORE_KEY)
      .maybeSingle();

    if (!error && data?.payload) {
      return data.payload as ConnectStateBundle;
    }

    const all = await loadAllStoreFromSupabase();
    const entry = all[CONNECT_STORE_KEY];
    return entry ? (entry as ConnectStateBundle) : null;
  } catch {
    return null;
  }
}

export async function loadConnectRelationalState(): Promise<ConnectStateBundle | null> {
  try {
    const [
      settingsRes,
      convRes,
      partRes,
      msgRes,
      reportRes,
      blockRes,
      assignRes,
      subRes,
      questRes,
      progRes,
      auditRes,
    ] = await Promise.all([
      supabase.from('connect_settings').select('*'),
      supabase.from('connect_conversations').select('*'),
      supabase.from('connect_participants').select('*'),
      supabase
        .from('connect_messages')
        .select('*')
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: true }),
      supabase.from('connect_message_reports').select('*'),
      supabase.from('connect_blocks').select('*'),
      supabase
        .from('connect_assignments')
        .select('*')
        .order('assigned_date', { ascending: false }),
      supabase.from('connect_submissions').select('*'),
      supabase
        .from('connect_daily_quests')
        .select('*')
        .neq('status', 'terminated')
        .order('created_at', { ascending: false }),
      supabase
        .from('connect_quest_daily_progress')
        .select('*')
        .order('progress_date', { ascending: true }),
      supabase
        .from('connect_progression_audit')
        .select('*')
        .order('created_at', { ascending: false }),
    ]);

    if (assignRes.error || convRes.error) {
      return null;
    }

    const globalRow = (settingsRes.data || []).find(
      (r: Record<string, unknown>) => r.id === 'global'
    );
    const userPreferences: ConnectStateBundle['userPreferences'] = {};
    for (const r of settingsRes.data || []) {
      if (r.scope === 'user' && r.user_id) {
        userPreferences[String(r.user_id)] = {
          userId: String(r.user_id),
          notifyMessages: Boolean(r.notify_messages),
          notifyAssignments: Boolean(r.notify_assignments),
          notifyQuestReminders: Boolean(r.notify_quest_reminders),
          notifyGlobalChat: Boolean(r.notify_global_chat),
          updatedAt: r.updated_at ? Date.parse(String(r.updated_at)) : Date.now(),
        };
      }
    }

    // Re-sign any private connect-images paths in parallel when present
    const pathsToSign = new Set<string>();
    for (const m of msgRes.data || []) {
      if (m.image_path) pathsToSign.add(String(m.image_path));
    }
    for (const a of assignRes.data || []) {
      if (a.image_path) pathsToSign.add(String(a.image_path));
    }
    for (const s of subRes.data || []) {
      if (s.image_path) pathsToSign.add(String(s.image_path));
    }

    const signedUrlMap = new Map<string, string>();
    if (pathsToSign.size > 0) {
      try {
        const { data: signedList } = await supabase.storage
          .from(CONNECT_IMAGES_BUCKET)
          .createSignedUrls(Array.from(pathsToSign), 60 * 60 * 24);
        for (const item of signedList || []) {
          if (item.path && item.signedUrl) {
            signedUrlMap.set(item.path, item.signedUrl);
          }
        }
      } catch {
        // Ignore signed URL batch failure
      }
    }

    const conversations: ConnectConversation[] = (convRes.data || []).map(
      (r: Record<string, unknown>) => ({
        id: String(r.id),
        type: r.type as ConnectConversation['type'],
        title: r.title ? String(r.title) : null,
        createdBy: String(r.created_by),
        directPairKey: r.direct_pair_key ? String(r.direct_pair_key) : null,
        lastMessageAt: r.last_message_at
          ? Date.parse(String(r.last_message_at))
          : null,
        lastMessagePreview: String(r.last_message_preview || ''),
        createdAt: Date.parse(String(r.created_at)),
        updatedAt: Date.parse(String(r.updated_at)),
      })
    );

    const participants: ConnectParticipant[] = (partRes.data || []).map(
      (r: Record<string, unknown>) => ({
        id: String(r.id),
        conversationId: String(r.conversation_id),
        userId: String(r.user_id),
        role: (r.role as 'admin' | 'member') || 'member',
        joinedAt: Date.parse(String(r.joined_at)),
        lastReadAt: Date.parse(String(r.last_read_at)),
        muted: Boolean(r.muted),
        removedAt: r.removed_at ? Date.parse(String(r.removed_at)) : null,
      })
    );

    const messages: ConnectMessage[] = (msgRes.data || []).map(
      (r: Record<string, unknown>) => {
        const imgPath = r.image_path ? String(r.image_path) : null;
        return {
          id: String(r.id),
          conversationId: String(r.conversation_id),
          senderId: String(r.sender_id),
          replyToId: r.reply_to_id ? String(r.reply_to_id) : null,
          body: String(r.body || ''),
          imagePath: imgPath,
          imageUrl:
            (imgPath && signedUrlMap.get(imgPath)) ||
            (r.image_url ? String(r.image_url) : null),
          imageWidth: r.image_width ? Number(r.image_width) : null,
          imageHeight: r.image_height ? Number(r.image_height) : null,
          imageSizeBytes: r.image_size_bytes ? Number(r.image_size_bytes) : null,
          createdAt: Date.parse(String(r.created_at)),
          expiresAt: Date.parse(String(r.expires_at)),
          deletedAt: r.deleted_at ? Date.parse(String(r.deleted_at)) : null,
          deletedBy: r.deleted_by ? String(r.deleted_by) : null,
        };
      }
    );

    const reports: ConnectMessageReport[] = (reportRes.data || []).map(
      (r: Record<string, unknown>) => ({
        id: String(r.id),
        messageId: String(r.message_id),
        conversationId: String(r.conversation_id),
        reporterId: String(r.reporter_id),
        reportedUserId: String(r.reported_user_id),
        reason: String(r.reason),
        status: r.status as ConnectMessageReport['status'],
        adminNote: String(r.admin_note || ''),
        createdAt: Date.parse(String(r.created_at)),
        reviewedAt: r.reviewed_at ? Date.parse(String(r.reviewed_at)) : null,
        reviewedBy: r.reviewed_by ? String(r.reviewed_by) : null,
      })
    );

    const blocks: ConnectBlock[] = (blockRes.data || []).map(
      (r: Record<string, unknown>) => ({
        blockerId: String(r.blocker_id),
        blockedId: String(r.blocked_id),
        createdAt: Date.parse(String(r.created_at)),
      })
    );

    const assignments: ConnectAssignment[] = (assignRes.data || []).map(
      (r: Record<string, unknown>) => {
        const imgPath = r.image_path ? String(r.image_path) : null;
        return {
          id: String(r.id),
          userId: String(r.user_id),
          title: String(r.title),
          instructions: String(r.instructions || ''),
          questionCount: Number(r.question_count),
          assignedDate: String(r.assigned_date),
          dueAt: Date.parse(String(r.due_at)),
          imagePath: imgPath,
          imageUrl:
            (imgPath && signedUrlMap.get(imgPath)) ||
            (r.image_url ? String(r.image_url) : null),
          status: r.status as ConnectAssignment['status'],
          issuedAt: r.issued_at ? Date.parse(String(r.issued_at)) : null,
          issuedBy: r.issued_by ? String(r.issued_by) : null,
          xpAwarded: Number(r.xp_awarded || 0),
          streakDelta: Number(r.streak_delta || 0),
          rewardTxId: r.reward_tx_id ? String(r.reward_tx_id) : null,
          createdBy: String(r.created_by || ''),
          createdAt: Date.parse(String(r.created_at)),
          updatedAt: Date.parse(String(r.updated_at)),
        };
      }
    );

    const submissions: ConnectSubmission[] = (subRes.data || []).map(
      (r: Record<string, unknown>) => {
        const imgPath = r.image_path ? String(r.image_path) : null;
        return {
          id: String(r.id),
          assignmentId: String(r.assignment_id),
          userId: String(r.user_id),
          answerText: String(r.answer_text || ''),
          imagePath: imgPath,
          imageUrl:
            (imgPath && signedUrlMap.get(imgPath)) ||
            (r.image_url ? String(r.image_url) : null),
          adminFeedback: String(r.admin_feedback || ''),
          reviewedBy: r.reviewed_by ? String(r.reviewed_by) : null,
          reviewedAt: r.reviewed_at ? Date.parse(String(r.reviewed_at)) : null,
          createdAt: Date.parse(String(r.created_at)),
          updatedAt: Date.parse(String(r.updated_at)),
        };
      }
    );

    const quests: ConnectDailyQuest[] = (questRes.data || []).map(
      (r: Record<string, unknown>) => ({
        id: String(r.id),
        userId: String(r.user_id),
        title: String(r.title),
        description: String(r.description || ''),
        startingTarget: Number(r.starting_target),
        currentDailyTarget: Number(r.current_daily_target),
        dailyIncrement: Number(r.daily_increment),
        overallGoal: Number(r.overall_goal),
        totalCompleted: Number(r.total_completed),
        startDate: String(r.start_date),
        expectedEndDate: String(r.expected_end_date),
        status: r.status as ConnectDailyQuest['status'],
        completedAt: r.completed_at ? Date.parse(String(r.completed_at)) : null,
        xpEarnedTotal: Number(r.xp_earned_total || 0),
        dailyWindowHours: Number(r.daily_window_hours || 25),
        dailyWindowStartedAt: Date.parse(String(r.daily_window_started_at)),
        createdBy: String(r.created_by || ''),
        createdAt: Date.parse(String(r.created_at)),
        updatedAt: Date.parse(String(r.updated_at)),
      })
    );

    const questDailyProgress: ConnectQuestDailyProgress[] = (
      progRes.data || []
    ).map((r: Record<string, unknown>) => ({
      id: String(r.id),
      questId: String(r.quest_id),
      userId: String(r.user_id),
      progressDate: String(r.progress_date),
      targetCount: Number(r.target_count),
      completedCount: Number(r.completed_count),
      completionPctCapped: Number(r.completion_pct_capped),
      exceededBonus: Number(r.exceeded_bonus || 0),
      windowExpiresAt: r.window_expires_at
        ? Date.parse(String(r.window_expires_at))
        : Date.now() + 25 * 3600 * 1000,
      note: String(r.note || ''),
      updatedBy: String(r.updated_by || ''),
      createdAt: Date.parse(String(r.created_at)),
      updatedAt: Date.parse(String(r.updated_at)),
    }));

    const progressionAudit: ConnectProgressionAudit[] = (
      auditRes.data || []
    ).map((r: Record<string, unknown>) => ({
      id: String(r.id),
      userId: String(r.user_id),
      assignmentId: r.assignment_id ? String(r.assignment_id) : null,
      questId: r.quest_id ? String(r.quest_id) : null,
      actionType: r.action_type as ConnectProgressionAudit['actionType'],
      xpDelta: Number(r.xp_delta || 0),
      streakDelta: Number(r.streak_delta || 0),
      questionsDelta: Number(r.questions_delta || 0),
      previousValue: String(r.previous_value || ''),
      newValue: String(r.new_value || ''),
      note: String(r.note || ''),
      actorId: String(r.actor_id || ''),
      idempotencyKey: r.idempotency_key ? String(r.idempotency_key) : null,
      createdAt: Date.parse(String(r.created_at)),
    }));

    return {
      settings: {
        defaultQuestionCount: Number(globalRow?.default_question_count ?? 15),
        dailyWindowHours: Number(globalRow?.daily_window_hours ?? 25),
        messageExpirationHours: Number(
          globalRow?.message_expiration_hours ?? 72
        ),
        maxImageSizeMb: Number(globalRow?.max_image_size_mb ?? 4),
      },
      userPreferences,
      conversations,
      participants,
      messages,
      reports,
      blocks,
      assignments,
      submissions,
      quests,
      questDailyProgress,
      progressionAudit,
    };
  } catch {
    return null;
  }
}

/* ---- Relational Table Sync Helpers (Silent No-Op When Migration Pending) ---- */

export async function syncConnectAssignmentRelational(
  assignment: ConnectAssignment
): Promise<void> {
  try {
    await supabase.from('connect_assignments').upsert(
      {
        id: assignment.id,
        user_id: assignment.userId,
        title: assignment.title,
        instructions: assignment.instructions,
        question_count: assignment.questionCount,
        assigned_date: assignment.assignedDate,
        due_at: new Date(assignment.dueAt).toISOString(),
        image_path: assignment.imagePath,
        image_url: assignment.imagePath ? null : assignment.imageUrl,
        status: assignment.status,
        issued_at: assignment.issuedAt
          ? new Date(assignment.issuedAt).toISOString()
          : null,
        issued_by: assignment.issuedBy,
        xp_awarded: assignment.xpAwarded,
        streak_delta: assignment.streakDelta,
        reward_tx_id: assignment.rewardTxId,
        created_by: assignment.createdBy,
      },
      { onConflict: 'id' }
    );
  } catch {
    // Fallback store keeps full state synchronized
  }
}

export async function callConnectMarkAssignmentGivenRpc(
  admin: DqrUser,
  assignmentId: string,
  xpDelta = 0,
  streakDelta = 0
): Promise<{ ok: boolean; alreadyIssued?: boolean }> {
  try {
    const { data, error } = await supabase.rpc(
      'connect_mark_assignment_given',
      {
        p_admin_id: admin.id,
        p_admin_pin: admin.pin,
        p_assignment_id: assignmentId,
        p_xp_delta: xpDelta,
        p_streak_delta: streakDelta,
      }
    );
    if (!error && data) {
      return {
        ok: true,
        alreadyIssued: Boolean((data as { already_issued?: boolean }).already_issued),
      };
    }
  } catch {
    // Fallback handled by caller when SQL migration isn't applied yet
  }
  return { ok: false };
}

export async function callConnectCompleteAssignmentRewardsRpc(
  actor: DqrUser,
  assignmentId: string,
  nextStatus: 'submitted' | 'reviewed',
  xpDelta: number,
  streakDelta: number
): Promise<{ ok: boolean; alreadyAwarded?: boolean }> {
  try {
    const { data, error } = await supabase.rpc(
      'connect_complete_assignment_rewards',
      {
        p_actor_id: actor.id,
        p_actor_pin: actor.pin,
        p_assignment_id: assignmentId,
        p_next_status: nextStatus,
        p_xp_delta: xpDelta,
        p_streak_delta: streakDelta,
      }
    );
    if (!error && data) {
      return {
        ok: true,
        alreadyAwarded: Boolean(
          (data as { already_awarded?: boolean }).already_awarded
        ),
      };
    }
  } catch {
    // Fallback handled by caller when SQL migration isn't applied yet
  }
  return { ok: false };
}

export async function syncConnectSubmissionRelational(
  sub: ConnectSubmission
): Promise<void> {
  try {
    await supabase.from('connect_submissions').upsert(
      {
        id: sub.id,
        assignment_id: sub.assignmentId,
        user_id: sub.userId,
        answer_text: sub.answerText,
        image_path: sub.imagePath,
        image_url: sub.imagePath ? null : sub.imageUrl,
        admin_feedback: sub.adminFeedback,
        reviewed_by: sub.reviewedBy,
        reviewed_at: sub.reviewedAt
          ? new Date(sub.reviewedAt).toISOString()
          : null,
      },
      { onConflict: 'id' }
    );
  } catch {
    // Fallback store handles state
  }
}

export async function syncConnectQuestRelational(
  quest: ConnectDailyQuest
): Promise<void> {
  try {
    await supabase.from('connect_daily_quests').upsert(
      {
        id: quest.id,
        user_id: quest.userId,
        title: quest.title,
        description: quest.description,
        starting_target: quest.startingTarget,
        current_daily_target: quest.currentDailyTarget,
        daily_increment: quest.dailyIncrement,
        overall_goal: quest.overallGoal,
        total_completed: quest.totalCompleted,
        start_date: quest.startDate,
        expected_end_date: quest.expectedEndDate,
        status: quest.status,
        completed_at: quest.completedAt
          ? new Date(quest.completedAt).toISOString()
          : null,
        xp_earned_total: quest.xpEarnedTotal,
        daily_window_hours: quest.dailyWindowHours,
        daily_window_started_at: new Date(
          quest.dailyWindowStartedAt
        ).toISOString(),
        created_by: quest.createdBy,
      },
      { onConflict: 'id' }
    );
  } catch {
    // Fallback
  }
}

export async function deleteConnectQuestRelational(
  questId: string
): Promise<void> {
  try {
    await supabase
      .from('connect_quest_daily_progress')
      .delete()
      .eq('quest_id', questId);
    await supabase
      .from('connect_progression_audit')
      .delete()
      .eq('quest_id', questId)
      .neq('action_type', 'assignment_completed');
    await supabase.from('connect_daily_quests').delete().eq('id', questId);
  } catch {
    // Fallback
  }
}

export async function syncConnectQuestDailyProgressRelational(
  log: ConnectQuestDailyProgress
): Promise<void> {
  try {
    await supabase.from('connect_quest_daily_progress').upsert(
      {
        id: log.id,
        quest_id: log.questId,
        user_id: log.userId,
        progress_date: log.progressDate,
        target_count: log.targetCount,
        completed_count: log.completedCount,
        completion_pct_capped: log.completionPctCapped,
        exceeded_bonus: log.exceededBonus,
        window_expires_at: new Date(log.windowExpiresAt).toISOString(),
        note: log.note,
        updated_by: log.updatedBy,
      },
      { onConflict: 'quest_id,progress_date' }
    );
  } catch {
    // Fallback
  }
}

export async function insertConnectAuditRelational(
  entry: ConnectProgressionAudit
): Promise<void> {
  try {
    await supabase.from('connect_progression_audit').upsert(
      {
        id: entry.id,
        user_id: entry.userId,
        assignment_id: entry.assignmentId || null,
        quest_id: entry.questId || null,
        action_type: entry.actionType,
        xp_delta: entry.xpDelta,
        streak_delta: entry.streakDelta,
        questions_delta: entry.questionsDelta,
        previous_value: entry.previousValue,
        new_value: entry.newValue,
        note: entry.note,
        actor_id: entry.actorId,
        idempotency_key: entry.idempotencyKey || null,
      },
      { onConflict: 'id' }
    );
  } catch {
    // Fallback
  }
}

export async function syncConnectConversationRelational(
  conv: ConnectConversation,
  participants: ConnectParticipant[]
): Promise<void> {
  try {
    await supabase.from('connect_conversations').upsert(
      {
        id: conv.id,
        type: conv.type,
        title: conv.title,
        created_by: conv.createdBy,
        direct_pair_key: conv.directPairKey || null,
        last_message_at: conv.lastMessageAt
          ? new Date(conv.lastMessageAt).toISOString()
          : null,
        last_message_preview: conv.lastMessagePreview,
      },
      { onConflict: 'id' }
    );
    if (participants.length > 0) {
      await supabase.from('connect_participants').upsert(
        participants.map((p) => ({
          id: p.id,
          conversation_id: p.conversationId,
          user_id: p.userId,
          role: p.role,
          muted: p.muted,
          last_read_at: new Date(p.lastReadAt).toISOString(),
          removed_at: p.removedAt
            ? new Date(p.removedAt).toISOString()
            : null,
        })),
        { onConflict: 'conversation_id,user_id' }
      );
    }
  } catch {
    // Fallback
  }
}

export async function callConnectSendMessageRpc(
  sender: DqrUser,
  msg: ConnectMessage
): Promise<boolean> {
  try {
    const { error } = await supabase.rpc('connect_send_message', {
      p_sender_id: sender.id,
      p_sender_pin: sender.pin,
      p_message_id: msg.id,
      p_conversation_id: msg.conversationId,
      p_body: msg.body,
      p_reply_to_id: msg.replyToId,
      p_image_path: msg.imagePath,
      p_image_url: msg.imagePath ? null : msg.imageUrl,
      p_image_width: msg.imageWidth ?? null,
      p_image_height: msg.imageHeight ?? null,
      p_image_size_bytes: msg.imageSizeBytes ?? null,
    });
    if (!error) return true;
  } catch {
    // Fallback store handles delivery when SQL migration isn't applied yet
  }
  return false;
}

export async function callConnectCleanupExpiredRpc(): Promise<void> {
  try {
    await supabase.rpc('connect_cleanup_expired_messages');
  } catch {
    // Safe no-op if migration not yet run
  }
}

export async function ensureGlobalCommunityRelational(users: DqrUser[]) {
  try {
    const admin = users.find((u) => u.role === 'admin') || users[0];
    if (!admin) return;
    await supabase.from('connect_conversations').upsert(
      {
        id: CONNECT_GLOBAL_CONVERSATION_ID,
        type: 'global_group',
        title: 'DQR GLOBAL COMMUNITY',
        created_by: admin.id,
      },
      { onConflict: 'id' }
    );
  } catch {
    // Safe no-op
  }
}
