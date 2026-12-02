import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  Castle,
  ChevronLeft,
  ChevronRight,
  Compass,
  Home,
  Lock,
  LogOut,
  Menu,
  Music,
  Pause,
  Play,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AchievementDef,
  AnonQuestionCategory,
  AnonymousQuestion,
  ArchivedNewspaperEdition,
  AuctionItem,
  AvatarFrameItem,
  CareerSpotlightPin,
  CertificateRecord,
  ChallengeClaimRequest,
  ConnectStateBundle,
  DailyUserQuote,
  DqrUser,
  DuelConfig,
  DuelMatch,
  DuelParticipantProgress,
  DuelQuestion,
  GalleryPhoto,
  IntroSettings,
  LevelRange,
  LiveQuizConfig,
  LiveQuizShow,
  MainTab,
  NewspaperEdition,
  NewspaperReactionKey,
  PastWinnerRecord,
  ProfileAccentId,
  QuizRecord,
  RankDef,
  RivalHistoryEvent,
  RivalRecord,
  ShowcaseBannerDef,
  ShowcaseBannerId,
  ShowcasePatternId,
  ShowcaseStatKey,
  SoundtrackTrack,
  StreakBand,
  SystemChallenge,
  SystemConfig,
  SystemGuidanceItem,
  SystemMessage,
  SystemPrediction,
  Territory,
  TitleItem,
  UserQuoteReactionKey,
  UserQuoteTag,
  UserWeeklyTracker,
  VerdictRecord,
  WrittenWorksheet,
} from './types';
import {
  buildUserSnapshot,
  countUserTerritories,
  formatRivalDate,
  parseQuestionsCount,
  resolveRank,
} from './utils/rivalHelpers';
import {
  createFreshWeeklySummary,
  createInitialWeeklyTracker,
  getWeekStartIso,
} from './utils/weeklyHelpers';
import { computeUserDethroneAlerts } from './utils/territoryHelpers';
import {
  buildTimeOfDayGreeting,
  buildYearEndLetterData,
  getLocalDayKey,
  isDecember31,
  TimeOfDayGreeting,
  YearlyUserRecord,
  YearEndLetterData,
} from './utils/yearEndHelpers';
import {
  computeAllDuelElos,
  DUEL_ACCEPT_WINDOW_MS,
  DUEL_REQUIRED_XP,
  selectDuelQuestions,
} from './utils/duelHelpers';
import { resolveQuizMvp } from './utils/cardExportHelpers';
import {
  INITIAL_DUEL_CONFIG,
  INITIAL_DUEL_QUESTIONS,
} from './data/duelBankSeed';
import {
  INITIAL_LIVE_QUIZ_CONFIG,
  INITIAL_LIVE_QUIZZES,
} from './data/liveQuizSeed';
import {
  INITIAL_AUCTIONS,
  INITIAL_BS_YEARS,
  INITIAL_CHALLENGES,
  INITIAL_GALLERY,
  INITIAL_GUIDANCE,
  INITIAL_INTRO_SETTINGS,
  INITIAL_NEWSPAPER,
  INITIAL_PAST_WINNERS,
  INITIAL_PREDICTIONS,
  INITIAL_QUIZZES,
  INITIAL_SYSTEM_CONFIG,
  INITIAL_SYSTEM_MESSAGES,
  INITIAL_TERRITORIES,
  INITIAL_USERS,
  INITIAL_VERDICTS,
} from './data/initialData';
import {
  DEFAULT_ACHIEVEMENTS,
  DEFAULT_LEVEL_RANGES,
  DEFAULT_RANKS,
  DEFAULT_STREAK_BANDS,
  FIFTY_TITLE_PRESETS,
  getXpCostForNextLevel,
} from './data/presets';
import { IntroductionPage } from './components/IntroductionPage';
import { HallOfFame } from './components/HallOfFame';
import { AscensionPath } from './components/AscensionPath';
import { TerritoriesPage } from './components/TerritoriesPage';
import { NewspaperPage } from './components/NewspaperPage';
import { SystemPage } from './components/SystemPage';
import { ExtraEnjoyPage, ExtraEnjoySubTab } from './components/ExtraEnjoyPage';
import { AdminPanel } from './components/AdminPanel';
import { LiveQuizPage } from './components/LiveQuizPage';
import { LiveQuizProjectorView } from './components/LiveQuizProjectorView';
import { LiveQuizPhoneBuzzer } from './components/LiveQuizPhoneBuzzer';
import { LiveQuizAudienceView } from './components/LiveQuizAudienceView';
import { DqrConnectPage } from './components/connect/DqrConnectPage';
import { CONNECT_STORE_KEY } from './lib/connectSupabase';
import {
  createInitialConnectState,
  getPendingAssignmentsCount,
  getTotalUnreadMessagesCount,
  syncGlobalCommunityParticipants,
} from './utils/connectHelpers';
import { LoginModal } from './components/LoginModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { PWAUpdatePrompt } from './components/PWAUpdatePrompt';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ToastHost, ToastItem, ToastTone } from './components/ToastHost';
import { YearEndLetterModal } from './components/YearEndLetterModal';
import {
  CelebrationFanfareModal,
  FanfareEvent,
} from './components/CelebrationFanfareModal';
import { ClubThemeSwitcher } from './components/ClubThemeSwitcher';
import {
  CLUB_THEMES,
  ClubThemeContext,
  ClubThemeId,
} from './utils/clubTheme';
import {
  deleteLiveQuizFromSupabaseTable,
  deleteQuizFromSupabaseTable,
  deleteUserFromSupabaseTable,
  formatRelativeLastSeen,
  loadAllStoreFromSupabase,
  loadLiveQuizzesFromSupabaseTable,
  loadQuizzesFromSupabaseTable,
  loadSystemMessagesFromSupabaseTable,
  loadTerritoriesFromSupabaseTable,
  loadUsersFromSupabaseTable,
  mapSupabaseRowToQuiz,
  mapSupabaseRowToSystemMessage,
  mapSupabaseRowToTerritory,
  mapSupabaseRowToUser,
  markUserOfflineKeepalive,
  PRESENCE_STALE_MS,
  saveStoreToSupabase,
  supabase,
  syncLiveQuizzesToSupabaseTable,
  syncQuizzesToSupabaseTable,
  syncSystemMessagesToSupabaseTable,
  syncTerritoriesToSupabaseTable,
  syncUsersToSupabaseTable,
  upsertQuizToSupabaseTable,
  upsertSystemMessageToSupabaseTable,
  upsertTerritoryToSupabaseTable,
  upsertUserToSupabaseTable,
} from './lib/supabase';

const FALLBACK_TERRITORY_ICONS: Record<
  string,
  { iconType: Territory['iconType']; customIconUrl: string | null }
> = Object.fromEntries(
  INITIAL_TERRITORIES.map((t) => [
    t.id,
    { iconType: t.iconType, customIconUrl: t.customIconUrl },
  ])
);

const STORAGE_KEYS = {
  intro: 'dqr_v2_intro',
  years: 'dqr_v2_years',
  quizzes: 'dqr_v2_quizzes',
  gallery: 'dqr_v2_gallery',
  users: 'dqr_v2_users',
  session: 'dqr_v2_session',
  ranks: 'dqr_v2_ranks',
  levels: 'dqr_v2_levels',
  streaks: 'dqr_v2_streaks',
  titles: 'dqr_v2_titles',
  auctions: 'dqr_v2_auctions',
  pastWinners: 'dqr_v2_past_winners',
  certificates: 'dqr_v2_certificates',
  territories: 'dqr_v2_territories',
  newspaper: 'dqr_v2_newspaper',
  newspaperArchive: 'dqr_v2_newspaper_archive',
  dismissedDethrones: 'dqr_v2_dismissed_dethrones',
  sysConfig: 'dqr_v2_sys_config',
  sysMsgs: 'dqr_v2_sys_msgs',
  predictions: 'dqr_v2_predictions',
  guidance: 'dqr_v2_guidance',
  challenges: 'dqr_v2_challenges',
  challengeClaims: 'dqr_v2_challenge_claims',
  verdicts: 'dqr_v2_verdicts',
  rivalries: 'dqr_v2_rivalries',
  weeklyTrackers: 'dqr_v2_weekly_trackers',
  anonQuestions: 'dqr_v2_anon_questions',
  userQuotes: 'dqr_v2_user_quotes',
  userMoods: 'dqr_v2_user_moods',
  userExtras: 'dqr_v2_user_extras',
  guestReaderId: 'dqr_v2_guest_id',
  yearlyRecords: 'dqr_v2_yearly_records',
  dailyCheckins: 'dqr_v2_daily_checkins',
  yearEndSeen: 'dqr_v2_yearend_seen',
  duelQuestions: 'dqr_v2_duel_questions',
  duelConfig: 'dqr_v2_duel_config',
  duelMatches: 'dqr_v2_duel_matches',
  liveQuizzes: 'dqr_v2_live_quizzes',
  liveQuizConfig: 'dqr_v2_live_quiz_config',
  liveQuizExtras: 'dqr_v2_live_quiz_extras',
  achievements: 'dqr_v2_achievements',
  writtenWorksheets: 'dqr_v2_written_worksheets',
  sessionLoginAt: 'dqr_v2_session_login_at',
  soundEnabled: 'dqr_v2_sound_enabled',
  soundVolume: 'dqr_v2_sound_volume',
  soundTrackIdx: 'dqr_v2_sound_track_idx',
  clubTheme: 'dqr_v2_club_theme',
  connectState: CONNECT_STORE_KEY,
};

interface StoredLiveQuizExtras {
  launchPin?: string;
  subtitle?: string;
  typographyPreset?: string;
  eventCrestUrl?: string;
}

interface StoredUserExtras {
  profileAccent?: ProfileAccentId | null;
  openForDuel?: boolean;
  duelStatusNote?: string;
  ownedFrameIds?: string[];
  equippedFrameId?: string | null;
  showcaseStats?: ShowcaseStatKey[];
  showcasePattern?: ShowcasePatternId;
  ownedBannerIds?: string[];
  equippedBannerId?: ShowcaseBannerId | null;
  mottoText?: string;
  spotlightPin?: CareerSpotlightPin | null;
  kickedAt?: number;
  lastSeenAt?: number;
}

function getOrCreateGuestReaderId(): string {
  try {
    const existing = localStorage.getItem(STORAGE_KEYS.guestReaderId);
    if (existing && existing.trim()) return existing;
    const created = `guest-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(STORAGE_KEYS.guestReaderId, created);
    return created;
  } catch {
    return 'guest-reader';
  }
}

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const params =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search)
      : null;

  const isProjectorMode = params?.get('projector') === 'live';
  const buzzerRoomCode = params?.get('buzzer')?.trim() || '';
  const partyWatchCode =
    params?.get('party')?.trim() ||
    params?.get('audience')?.trim() ||
    params?.get('watch')?.trim() ||
    '';

  if (isProjectorMode) {
    return <LiveQuizProjectorView />;
  }

  if (buzzerRoomCode) {
    return <LiveQuizPhoneBuzzer roomCode={buzzerRoomCode} />;
  }

  if (partyWatchCode) {
    return (
      <LiveQuizAudienceView
        initialPartyCode={partyWatchCode}
        onExit={() => {
          if (typeof window !== 'undefined') {
            window.location.search = '';
          }
        }}
      />
    );
  }

  return <MainDqrApp />;
}

function MainDqrApp() {
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [pendingTab, setPendingTab] = useState<MainTab | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    loadStored<boolean>(STORAGE_KEYS.soundEnabled, false)
  );
  const [soundVolume, setSoundVolume] = useState<number>(() =>
    loadStored<number>(STORAGE_KEYS.soundVolume, 0.65)
  );
  const [soundTrackIdx, setSoundTrackIdx] = useState<number>(() =>
    loadStored<number>(STORAGE_KEYS.soundTrackIdx, 0)
  );
  const [clubThemeId, setClubThemeId] = useState<ClubThemeId>(() => {
    const stored = loadStored<string>(STORAGE_KEYS.clubTheme, 'obsidian');
    return stored === 'parchment' ||
      stored === 'emerald' ||
      stored === 'sovereign' ||
      stored === 'strategist' ||
      stored === 'atelier'
      ? stored
      : 'obsidian';
  });
  const activeTheme = CLUB_THEMES[clubThemeId];

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.clubTheme, JSON.stringify(clubThemeId));
    } catch {
      // Ignore quota errors
    }
    document.documentElement.dataset.clubTheme = clubThemeId;
    document.body.style.backgroundColor = activeTheme.bodyBgHex;
    document.body.style.color = activeTheme.bodyInkHex;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', activeTheme.metaThemeColor);
    }
  }, [clubThemeId, activeTheme]);

  const themeContextValue = useMemo(
    () => ({
      themeId: clubThemeId,
      theme: activeTheme,
      setThemeId: setClubThemeId,
    }),
    [clubThemeId, activeTheme]
  );

  const [soundPopoverOpen, setSoundPopoverOpen] = useState(false);
  const [isTimedBattleActive, setIsTimedBattleActive] = useState(false);
  const [fanfareEvent, setFanfareEvent] = useState<FanfareEvent | null>(null);
  const siteAudioRef = useRef<HTMLAudioElement | null>(null);
  const hydratingRef = useRef(false);
  const dailyAutoRanForDayRef = useRef<string | null>(null);
  const prevCelebrationRef = useRef<{
    userId: string;
    rankId: string;
    ownedTitleIds: string[];
  } | null>(null);

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const pushToast = (message: string, tone: ToastTone = 'gold') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  };

  const [introSettings, setIntroSettings] = useState<IntroSettings>(() =>
    loadStored(STORAGE_KEYS.intro, INITIAL_INTRO_SETTINGS)
  );
  const [bsYears, setBsYears] = useState<string[]>(() =>
    loadStored(STORAGE_KEYS.years, INITIAL_BS_YEARS)
  );
  const [quizzes, setQuizzes] = useState<QuizRecord[]>(() =>
    loadStored(STORAGE_KEYS.quizzes, INITIAL_QUIZZES)
  );
  const [gallery, setGallery] = useState<GalleryPhoto[]>(() =>
    loadStored(STORAGE_KEYS.gallery, INITIAL_GALLERY)
  );
  const [users, setUsers] = useState<DqrUser[]>(() =>
    loadStored(STORAGE_KEYS.users, INITIAL_USERS)
  );
  // Logged out by default unless a verified session was stored
  const [currentUserId, setCurrentUserId] = useState<string | null>(() =>
    loadStored<string | null>(STORAGE_KEYS.session, null)
  );
  const [guestReaderId] = useState<string>(() => getOrCreateGuestReaderId());

  const [ranks, setRanks] = useState<RankDef[]>(() =>
    loadStored(STORAGE_KEYS.ranks, DEFAULT_RANKS)
  );
  const [levelRanges, setLevelRanges] = useState<LevelRange[]>(() =>
    loadStored(STORAGE_KEYS.levels, DEFAULT_LEVEL_RANGES)
  );
  const [streakBands, setStreakBands] = useState<StreakBand[]>(() =>
    loadStored(STORAGE_KEYS.streaks, DEFAULT_STREAK_BANDS)
  );
  const [titles, setTitles] = useState<TitleItem[]>(() =>
    loadStored(STORAGE_KEYS.titles, FIFTY_TITLE_PRESETS)
  );
  const [achievements, setAchievements] = useState<AchievementDef[]>(() =>
    loadStored(STORAGE_KEYS.achievements, DEFAULT_ACHIEVEMENTS)
  );
  const [writtenWorksheets, setWrittenWorksheets] = useState<WrittenWorksheet[]>(
    () => loadStored(STORAGE_KEYS.writtenWorksheets, [])
  );
  const [auctions, setAuctions] = useState<AuctionItem[]>(() =>
    loadStored(STORAGE_KEYS.auctions, INITIAL_AUCTIONS)
  );
  const [pastWinners, setPastWinners] = useState<PastWinnerRecord[]>(() =>
    loadStored(STORAGE_KEYS.pastWinners, INITIAL_PAST_WINNERS)
  );
  const [certificates, setCertificates] = useState<CertificateRecord[]>(() =>
    loadStored(STORAGE_KEYS.certificates, [])
  );
  const [territories, setTerritories] = useState<Territory[]>(() =>
    loadStored(STORAGE_KEYS.territories, INITIAL_TERRITORIES)
  );
  const [newspaper, setNewspaper] = useState<NewspaperEdition>(() =>
    loadStored(STORAGE_KEYS.newspaper, INITIAL_NEWSPAPER)
  );
  const [newspaperArchive, setNewspaperArchive] = useState<
    ArchivedNewspaperEdition[]
  >(() => loadStored(STORAGE_KEYS.newspaperArchive, []));
  const [dismissedDethroneIds, setDismissedDethroneIds] = useState<string[]>(
    () => loadStored(STORAGE_KEYS.dismissedDethrones, [])
  );
  const [systemConfig, setSystemConfig] = useState<SystemConfig>(() =>
    loadStored(STORAGE_KEYS.sysConfig, INITIAL_SYSTEM_CONFIG)
  );
  const [systemMessages, setSystemMessages] = useState<SystemMessage[]>(() =>
    loadStored(STORAGE_KEYS.sysMsgs, INITIAL_SYSTEM_MESSAGES)
  );
  const [predictions, setPredictions] = useState<SystemPrediction[]>(() =>
    loadStored(STORAGE_KEYS.predictions, INITIAL_PREDICTIONS)
  );
  const [guidance, setGuidance] = useState<SystemGuidanceItem[]>(() =>
    loadStored(STORAGE_KEYS.guidance, INITIAL_GUIDANCE)
  );
  const [challenges, setChallenges] = useState<SystemChallenge[]>(() =>
    loadStored(STORAGE_KEYS.challenges, INITIAL_CHALLENGES)
  );
  const [challengeClaims, setChallengeClaims] = useState<ChallengeClaimRequest[]>(
    () => loadStored(STORAGE_KEYS.challengeClaims, [])
  );
  const [verdicts, setVerdicts] = useState<VerdictRecord[]>(() =>
    loadStored(STORAGE_KEYS.verdicts, INITIAL_VERDICTS)
  );
  const [rivalries, setRivalries] = useState<RivalRecord[]>(() =>
    loadStored(STORAGE_KEYS.rivalries, [])
  );
  const [weeklyTrackers, setWeeklyTrackers] = useState<
    Record<string, UserWeeklyTracker>
  >(() => loadStored(STORAGE_KEYS.weeklyTrackers, {}));
  const [anonQuestions, setAnonQuestions] = useState<AnonymousQuestion[]>(() =>
    loadStored(STORAGE_KEYS.anonQuestions, [])
  );
  const [userQuotes, setUserQuotes] = useState<DailyUserQuote[]>(() =>
    loadStored(STORAGE_KEYS.userQuotes, [])
  );
  const [yearlyRecords, setYearlyRecords] = useState<
    Record<string, YearlyUserRecord>
  >(() => loadStored(STORAGE_KEYS.yearlyRecords, {}));
  const [duelQuestions, setDuelQuestions] = useState<DuelQuestion[]>(() =>
    loadStored(STORAGE_KEYS.duelQuestions, INITIAL_DUEL_QUESTIONS)
  );
  const [duelConfig, setDuelConfig] = useState<DuelConfig>(() =>
    loadStored(STORAGE_KEYS.duelConfig, INITIAL_DUEL_CONFIG)
  );
  const [duelMatches, setDuelMatches] = useState<DuelMatch[]>(() =>
    loadStored(STORAGE_KEYS.duelMatches, [])
  );
  const [liveQuizzes, setLiveQuizzes] = useState<LiveQuizShow[]>(() =>
    loadStored(STORAGE_KEYS.liveQuizzes, INITIAL_LIVE_QUIZZES)
  );
  const [liveQuizConfig, setLiveQuizConfig] = useState<LiveQuizConfig>(() =>
    loadStored(STORAGE_KEYS.liveQuizConfig, INITIAL_LIVE_QUIZ_CONFIG)
  );
  const [connectState, setConnectState] = useState<ConnectStateBundle>(() =>
    syncGlobalCommunityParticipants(
      loadStored(
        STORAGE_KEYS.connectState,
        createInitialConnectState(INITIAL_USERS)
      ),
      INITIAL_USERS
    )
  );
  const [liveQuizUnlocked, setLiveQuizUnlocked] = useState(false);
  const [dailyGreeting, setDailyGreeting] = useState<{
    userId: string;
    greeting: TimeOfDayGreeting;
  } | null>(null);
  const [yearEndLetterData, setYearEndLetterData] =
    useState<YearEndLetterData | null>(null);
  const [yearEndLetterOpen, setYearEndLetterOpen] = useState(false);
  const [extraSubTab, setExtraSubTab] =
    useState<ExtraEnjoySubTab>('question-form');
  const [goodbyeUsername, setGoodbyeUsername] = useState<string | null>(null);
  const goodbyeTimerRef = useRef<number | null>(null);
  const [outbidAlerts, setOutbidAlerts] = useState<
    { auctionId: string; titleName: string; newBid: number; bidderName: string }[]
  >([]);
  const prevAuctionLeadersRef = useRef<
    Record<string, { highestBidderId: string | null; currentBid: number }>
  >({});

  const [supabaseReady, setSupabaseReady] = useState(false);
  const supabaseReadyRef = useRef(false);
  const supabaseHydratedRef = useRef(false);
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [livePresenceIds, setLivePresenceIds] = useState<string[]>([]);
  const [presenceReady, setPresenceReady] = useState<boolean>(false);
  const [presenceTick, setPresenceTick] = useState<number>(() => Date.now());
  const presenceTabKeyRef = useRef<string>(
    `tab-${Math.random().toString(36).slice(2, 10)}-${Date.now()}`
  );
  const usersRef = useRef(users);
  usersRef.current = users;
  const duelQuestionsRef = useRef(duelQuestions);
  duelQuestionsRef.current = duelQuestions;
  const duelConfigRef = useRef(duelConfig);
  duelConfigRef.current = duelConfig;
  const duelMatchesRef = useRef(duelMatches);
  duelMatchesRef.current = duelMatches;
  const duelBroadcastRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const userMoodsRef = useRef<Record<string, string | null>>(
    loadStored<Record<string, string | null>>(STORAGE_KEYS.userMoods, {})
  );
  const userExtrasRef = useRef<Record<string, StoredUserExtras>>(
    loadStored<Record<string, StoredUserExtras>>(STORAGE_KEYS.userExtras, {})
  );
  const quizzesRef = useRef(quizzes);
  quizzesRef.current = quizzes;
  const lastSyncedJsonRef = useRef<Record<string, string>>({});
  const lastSyncedUsersJsonRef = useRef<string>('');
  const lastSyncedQuizzesJsonRef = useRef<string>('');
  const lastSyncedTerritoriesJsonRef = useRef<string>('');
  const lastSyncedMessagesJsonRef = useRef<string>('');
  const lastSyncedLiveQuizzesJsonRef = useRef<string>('');
  const skipNextRivalDiffRef = useRef(false);
  const userWriteFenceRef = useRef<
    Record<
      string,
      {
        xp: number;
        level: number;
        streak: number;
        rankId: string;
        expiresAt: number;
      }
    >
  >({});
  const levelUpLockRef = useRef<Record<string, number>>({});
  const sessionLoginAtRef = useRef<number>(
    loadStored<number>(STORAGE_KEYS.sessionLoginAt, 0)
  );
  const prevRivalSnapshotRef = useRef<{
    users: Record<
      string,
      { xp: number; rankId: string; streak: number; questions: number }
    >;
    territoryCounts: Record<string, number>;
    challengeCompletions: Record<string, string[]>;
  } | null>(null);

  const applyRemoteStore = useCallback((remote: Record<string, unknown>) => {
    let anyDiff = false;
    const isChanged = (key: string): boolean => {
      if (!(key in remote) || remote[key] === undefined || remote[key] === null)
        return false;
      const serialized = JSON.stringify(remote[key]);
      if (lastSyncedJsonRef.current[key] === serialized) return false;
      lastSyncedJsonRef.current[key] = serialized;
      anyDiff = true;
      return true;
    };

    if (
      remote[STORAGE_KEYS.users] ||
      remote[STORAGE_KEYS.territories] ||
      remote[STORAGE_KEYS.challenges]
    ) {
      skipNextRivalDiffRef.current = true;
    }

    if (isChanged(STORAGE_KEYS.intro))
      setIntroSettings(remote[STORAGE_KEYS.intro] as IntroSettings);
    if (isChanged(STORAGE_KEYS.years))
      setBsYears(remote[STORAGE_KEYS.years] as string[]);
    if (isChanged(STORAGE_KEYS.quizzes)) {
      const nextQuizzes = remote[STORAGE_KEYS.quizzes] as QuizRecord[];
      lastSyncedQuizzesJsonRef.current =
        lastSyncedJsonRef.current[STORAGE_KEYS.quizzes];
      quizzesRef.current = nextQuizzes;
      setQuizzes(nextQuizzes);
    }
    if (isChanged(STORAGE_KEYS.gallery))
      setGallery(remote[STORAGE_KEYS.gallery] as GalleryPhoto[]);
    if (isChanged(STORAGE_KEYS.userMoods)) {
      const incomingMoods = remote[STORAGE_KEYS.userMoods] as Record<
        string,
        string | null
      >;
      userMoodsRef.current = { ...userMoodsRef.current, ...incomingMoods };
      try {
        localStorage.setItem(
          STORAGE_KEYS.userMoods,
          JSON.stringify(userMoodsRef.current)
        );
      } catch {
        // Ignore quota errors
      }
      if (!remote[STORAGE_KEYS.users]) {
        const patchedUsers = usersRef.current.map((u) =>
          u.id in incomingMoods ? { ...u, mood: incomingMoods[u.id] } : u
        );
        usersRef.current = patchedUsers;
        setUsers(patchedUsers);
      }
    }
    if (isChanged(STORAGE_KEYS.userExtras)) {
      const incomingExtras = remote[STORAGE_KEYS.userExtras] as Record<
        string,
        StoredUserExtras
      >;
      userExtrasRef.current = { ...userExtrasRef.current, ...incomingExtras };
      try {
        localStorage.setItem(
          STORAGE_KEYS.userExtras,
          JSON.stringify(userExtrasRef.current)
        );
      } catch {
        // Ignore quota errors
      }
      if (!remote[STORAGE_KEYS.users]) {
        const patchedUsers = usersRef.current.map((u) =>
          u.id in incomingExtras ? { ...u, ...incomingExtras[u.id] } : u
        );
        usersRef.current = patchedUsers;
        setUsers(patchedUsers);
      }
    }
    if (isChanged(STORAGE_KEYS.users)) {
      const nextUsers = (remote[STORAGE_KEYS.users] as DqrUser[]).map((u) => {
        let updated = u;
        if (updated.mood === undefined && updated.id in userMoodsRef.current) {
          updated = { ...updated, mood: userMoodsRef.current[updated.id] };
        }
        const extras = userExtrasRef.current[updated.id];
        if (extras) {
          updated = {
            ...updated,
            ...(updated.profileAccent === undefined &&
            extras.profileAccent !== undefined
              ? { profileAccent: extras.profileAccent }
              : {}),
            ...(updated.openForDuel === undefined &&
            extras.openForDuel !== undefined
              ? { openForDuel: extras.openForDuel }
              : {}),
            ...(updated.duelStatusNote === undefined &&
            extras.duelStatusNote !== undefined
              ? { duelStatusNote: extras.duelStatusNote }
              : {}),
            ...(updated.ownedFrameIds === undefined &&
            extras.ownedFrameIds !== undefined
              ? { ownedFrameIds: extras.ownedFrameIds }
              : {}),
            ...(updated.equippedFrameId === undefined &&
            extras.equippedFrameId !== undefined
              ? { equippedFrameId: extras.equippedFrameId }
              : {}),
            ...(updated.showcaseStats === undefined &&
            extras.showcaseStats !== undefined
              ? { showcaseStats: extras.showcaseStats }
              : {}),
            ...(updated.showcasePattern === undefined &&
            extras.showcasePattern !== undefined
              ? { showcasePattern: extras.showcasePattern }
              : {}),
            ...(updated.ownedBannerIds === undefined &&
            extras.ownedBannerIds !== undefined
              ? { ownedBannerIds: extras.ownedBannerIds }
              : {}),
            ...(updated.equippedBannerId === undefined &&
            extras.equippedBannerId !== undefined
              ? { equippedBannerId: extras.equippedBannerId }
              : {}),
            ...(updated.mottoText === undefined &&
            extras.mottoText !== undefined
              ? { mottoText: extras.mottoText }
              : {}),
            ...(updated.spotlightPin === undefined &&
            extras.spotlightPin !== undefined
              ? { spotlightPin: extras.spotlightPin }
              : {}),
            ...(updated.kickedAt === undefined &&
            extras.kickedAt !== undefined
              ? { kickedAt: extras.kickedAt }
              : {}),
            ...(updated.lastSeenAt === undefined &&
            extras.lastSeenAt !== undefined
              ? { lastSeenAt: extras.lastSeenAt }
              : {}),
          };
        }
        const fence = userWriteFenceRef.current[updated.id];
        if (fence && Date.now() < fence.expiresAt) {
          const remoteMatched =
            updated.xp === fence.xp &&
            updated.level === fence.level &&
            updated.streak === fence.streak &&
            updated.rankId === fence.rankId;
          if (remoteMatched) {
            delete userWriteFenceRef.current[updated.id];
          } else {
            updated = {
              ...updated,
              xp: fence.xp,
              level: fence.level,
              streak: fence.streak,
              rankId: fence.rankId,
            };
          }
        }
        return updated;
      });
      lastSyncedUsersJsonRef.current =
        lastSyncedJsonRef.current[STORAGE_KEYS.users];
      usersRef.current = nextUsers;
      setUsers(nextUsers);
    }
    if (isChanged(STORAGE_KEYS.ranks))
      setRanks(remote[STORAGE_KEYS.ranks] as RankDef[]);
    if (isChanged(STORAGE_KEYS.levels))
      setLevelRanges(remote[STORAGE_KEYS.levels] as LevelRange[]);
    if (isChanged(STORAGE_KEYS.streaks))
      setStreakBands(remote[STORAGE_KEYS.streaks] as StreakBand[]);
    if (isChanged(STORAGE_KEYS.titles))
      setTitles(remote[STORAGE_KEYS.titles] as TitleItem[]);
    if (isChanged(STORAGE_KEYS.achievements))
      setAchievements(remote[STORAGE_KEYS.achievements] as AchievementDef[]);
    if (isChanged(STORAGE_KEYS.writtenWorksheets))
      setWrittenWorksheets(
        remote[STORAGE_KEYS.writtenWorksheets] as WrittenWorksheet[]
      );
    if (isChanged(STORAGE_KEYS.auctions))
      setAuctions(remote[STORAGE_KEYS.auctions] as AuctionItem[]);
    if (isChanged(STORAGE_KEYS.pastWinners))
      setPastWinners(remote[STORAGE_KEYS.pastWinners] as PastWinnerRecord[]);
    if (isChanged(STORAGE_KEYS.certificates))
      setCertificates(remote[STORAGE_KEYS.certificates] as CertificateRecord[]);
    if (isChanged(STORAGE_KEYS.territories)) {
      lastSyncedTerritoriesJsonRef.current =
        lastSyncedJsonRef.current[STORAGE_KEYS.territories];
      setTerritories(remote[STORAGE_KEYS.territories] as Territory[]);
    }
    if (isChanged(STORAGE_KEYS.newspaper))
      setNewspaper(remote[STORAGE_KEYS.newspaper] as NewspaperEdition);
    if (isChanged(STORAGE_KEYS.newspaperArchive))
      setNewspaperArchive(
        remote[STORAGE_KEYS.newspaperArchive] as ArchivedNewspaperEdition[]
      );
    if (isChanged(STORAGE_KEYS.sysConfig))
      setSystemConfig(remote[STORAGE_KEYS.sysConfig] as SystemConfig);
    if (isChanged(STORAGE_KEYS.sysMsgs)) {
      lastSyncedMessagesJsonRef.current =
        lastSyncedJsonRef.current[STORAGE_KEYS.sysMsgs];
      setSystemMessages(remote[STORAGE_KEYS.sysMsgs] as SystemMessage[]);
    }
    if (isChanged(STORAGE_KEYS.predictions))
      setPredictions(remote[STORAGE_KEYS.predictions] as SystemPrediction[]);
    if (isChanged(STORAGE_KEYS.guidance))
      setGuidance(remote[STORAGE_KEYS.guidance] as SystemGuidanceItem[]);
    if (isChanged(STORAGE_KEYS.challenges))
      setChallenges(remote[STORAGE_KEYS.challenges] as SystemChallenge[]);
    if (isChanged(STORAGE_KEYS.challengeClaims))
      setChallengeClaims(
        remote[STORAGE_KEYS.challengeClaims] as ChallengeClaimRequest[]
      );
    if (isChanged(STORAGE_KEYS.verdicts))
      setVerdicts(remote[STORAGE_KEYS.verdicts] as VerdictRecord[]);
    if (isChanged(STORAGE_KEYS.rivalries))
      setRivalries(remote[STORAGE_KEYS.rivalries] as RivalRecord[]);
    if (isChanged(STORAGE_KEYS.weeklyTrackers))
      setWeeklyTrackers(
        remote[STORAGE_KEYS.weeklyTrackers] as Record<string, UserWeeklyTracker>
      );
    if (isChanged(STORAGE_KEYS.anonQuestions))
      setAnonQuestions(
        remote[STORAGE_KEYS.anonQuestions] as AnonymousQuestion[]
      );
    if (isChanged(STORAGE_KEYS.userQuotes))
      setUserQuotes(remote[STORAGE_KEYS.userQuotes] as DailyUserQuote[]);
    if (isChanged(STORAGE_KEYS.yearlyRecords))
      setYearlyRecords(
        remote[STORAGE_KEYS.yearlyRecords] as Record<string, YearlyUserRecord>
      );
    if (isChanged(STORAGE_KEYS.duelQuestions)) {
      const nextBank = remote[STORAGE_KEYS.duelQuestions] as DuelQuestion[];
      duelQuestionsRef.current = nextBank;
      setDuelQuestions(nextBank);
    }
    if (isChanged(STORAGE_KEYS.duelConfig)) {
      const nextCfg = remote[STORAGE_KEYS.duelConfig] as DuelConfig;
      duelConfigRef.current = nextCfg;
      setDuelConfig(nextCfg);
    }
    if (isChanged(STORAGE_KEYS.duelMatches)) {
      const nextMatches = remote[STORAGE_KEYS.duelMatches] as DuelMatch[];
      duelMatchesRef.current = nextMatches;
      setDuelMatches(nextMatches);
    }
    if (isChanged(STORAGE_KEYS.liveQuizzes)) {
      setLiveQuizzes(remote[STORAGE_KEYS.liveQuizzes] as LiveQuizShow[]);
    }
    if (isChanged(STORAGE_KEYS.liveQuizConfig)) {
      setLiveQuizConfig(remote[STORAGE_KEYS.liveQuizConfig] as LiveQuizConfig);
    }
    if (isChanged(STORAGE_KEYS.connectState)) {
      const incomingConnect = remote[
        STORAGE_KEYS.connectState
      ] as ConnectStateBundle;
      setConnectState(
        syncGlobalCommunityParticipants(incomingConnect, usersRef.current)
      );
    }

    if (!anyDiff) {
      skipNextRivalDiffRef.current = false;
    }
  }, []);

  const hydrateFromSupabase = useCallback(async () => {
    if (hydratingRef.current) return;
    hydratingRef.current = true;
    try {
    const [
      remote,
      tableUsers,
      tableQuizzes,
      tableTerritories,
      tableMessages,
      tableLiveQuizzes,
    ] = await Promise.all([
        loadAllStoreFromSupabase(),
        loadUsersFromSupabaseTable(),
        loadQuizzesFromSupabaseTable(),
        loadTerritoriesFromSupabaseTable(FALLBACK_TERRITORY_ICONS),
        loadSystemMessagesFromSupabaseTable(),
        loadLiveQuizzesFromSupabaseTable(),
      ]);

    const merged: Record<string, unknown> = { ...remote };
    if (tableUsers && tableUsers.length > 0) {
      const moodById = new Map<string, string | null>(
        Object.entries(userMoodsRef.current)
      );
      const extrasById = new Map<string, StoredUserExtras>(
        Object.entries(userExtrasRef.current)
      );
      const mergeExtrasIntoMap = (uid: string, src: StoredUserExtras) => {
        const prev = extrasById.get(uid) || {};
        extrasById.set(uid, {
          ...prev,
          ...(src.profileAccent !== undefined
            ? { profileAccent: src.profileAccent }
            : {}),
          ...(src.openForDuel !== undefined
            ? { openForDuel: src.openForDuel }
            : {}),
          ...(src.duelStatusNote !== undefined
            ? { duelStatusNote: src.duelStatusNote }
            : {}),
          ...(src.ownedFrameIds !== undefined
            ? { ownedFrameIds: src.ownedFrameIds }
            : {}),
          ...(src.equippedFrameId !== undefined
            ? { equippedFrameId: src.equippedFrameId }
            : {}),
          ...(src.showcaseStats !== undefined
            ? { showcaseStats: src.showcaseStats }
            : {}),
          ...(src.showcasePattern !== undefined
            ? { showcasePattern: src.showcasePattern }
            : {}),
          ...(src.ownedBannerIds !== undefined
            ? { ownedBannerIds: src.ownedBannerIds }
            : {}),
          ...(src.equippedBannerId !== undefined
            ? { equippedBannerId: src.equippedBannerId }
            : {}),
          ...(src.mottoText !== undefined
            ? { mottoText: src.mottoText }
            : {}),
          ...(src.spotlightPin !== undefined
            ? { spotlightPin: src.spotlightPin }
            : {}),
          ...(src.kickedAt !== undefined ? { kickedAt: src.kickedAt } : {}),
          ...(src.lastSeenAt !== undefined
            ? { lastSeenAt: src.lastSeenAt }
            : {}),
        });
      };
      for (const u of usersRef.current) {
        if (u.mood !== undefined) {
          moodById.set(u.id, u.mood ?? null);
        }
        if (
          u.profileAccent !== undefined ||
          u.openForDuel !== undefined ||
          u.duelStatusNote !== undefined ||
          u.ownedFrameIds !== undefined ||
          u.equippedFrameId !== undefined ||
          u.showcaseStats !== undefined ||
          u.showcasePattern !== undefined ||
          u.ownedBannerIds !== undefined ||
          u.equippedBannerId !== undefined ||
          u.mottoText !== undefined ||
          u.spotlightPin !== undefined ||
          u.kickedAt !== undefined ||
          u.lastSeenAt !== undefined
        ) {
          mergeExtrasIntoMap(u.id, {
            profileAccent: u.profileAccent,
            openForDuel: u.openForDuel,
            duelStatusNote: u.duelStatusNote,
            ownedFrameIds: u.ownedFrameIds,
            equippedFrameId: u.equippedFrameId,
            showcaseStats: u.showcaseStats,
            showcasePattern: u.showcasePattern,
            ownedBannerIds: u.ownedBannerIds,
            equippedBannerId: u.equippedBannerId,
            mottoText: u.mottoText,
            spotlightPin: u.spotlightPin,
            kickedAt: u.kickedAt,
            lastSeenAt: u.lastSeenAt,
          });
        }
      }
      if (Array.isArray(remote[STORAGE_KEYS.users])) {
        for (const u of remote[STORAGE_KEYS.users] as DqrUser[]) {
          if (u.mood !== undefined) {
            moodById.set(u.id, u.mood ?? null);
          }
          if (
            u.profileAccent !== undefined ||
            u.openForDuel !== undefined ||
            u.duelStatusNote !== undefined ||
            u.ownedFrameIds !== undefined ||
            u.equippedFrameId !== undefined ||
            u.showcaseStats !== undefined ||
            u.showcasePattern !== undefined ||
            u.ownedBannerIds !== undefined ||
            u.equippedBannerId !== undefined ||
            u.mottoText !== undefined ||
            u.spotlightPin !== undefined ||
            u.kickedAt !== undefined ||
            u.lastSeenAt !== undefined
          ) {
            mergeExtrasIntoMap(u.id, {
              profileAccent: u.profileAccent,
              openForDuel: u.openForDuel,
              duelStatusNote: u.duelStatusNote,
              ownedFrameIds: u.ownedFrameIds,
              equippedFrameId: u.equippedFrameId,
              showcaseStats: u.showcaseStats,
              showcasePattern: u.showcasePattern,
              ownedBannerIds: u.ownedBannerIds,
              equippedBannerId: u.equippedBannerId,
              mottoText: u.mottoText,
              spotlightPin: u.spotlightPin,
              kickedAt: u.kickedAt,
              lastSeenAt: u.lastSeenAt,
            });
          }
        }
      }
      const remoteMoods = remote[STORAGE_KEYS.userMoods] as
        | Record<string, string | null>
        | undefined;
      if (remoteMoods && typeof remoteMoods === 'object') {
        for (const [uid, moodVal] of Object.entries(remoteMoods)) {
          moodById.set(uid, moodVal ?? null);
        }
      }
      const remoteExtras = remote[STORAGE_KEYS.userExtras] as
        | Record<string, StoredUserExtras>
        | undefined;
      if (remoteExtras && typeof remoteExtras === 'object') {
        for (const [uid, exVal] of Object.entries(remoteExtras)) {
          if (exVal && typeof exVal === 'object') {
            mergeExtrasIntoMap(uid, exVal);
          }
        }
      }
      merged[STORAGE_KEYS.users] = tableUsers.map((u) => {
        const moodPatch = moodById.has(u.id)
          ? { mood: moodById.get(u.id) ?? null }
          : {};
        const extrasPatch = extrasById.get(u.id) || {};
        return { ...u, ...moodPatch, ...extrasPatch };
      });
    }
    if (tableQuizzes && tableQuizzes.length > 0) {
      const storeQuizzes = Array.isArray(remote[STORAGE_KEYS.quizzes])
        ? (remote[STORAGE_KEYS.quizzes] as QuizRecord[])
        : [];
      const ratingsById = new Map<string, Record<string, number>>();
      for (const q of quizzesRef.current) {
        if (q.playerRatings && Object.keys(q.playerRatings).length > 0) {
          ratingsById.set(q.id, q.playerRatings);
        }
      }
      for (const q of storeQuizzes) {
        if (q.playerRatings && Object.keys(q.playerRatings).length > 0) {
          ratingsById.set(q.id, q.playerRatings);
        }
      }
      merged[STORAGE_KEYS.quizzes] = tableQuizzes.map((q) => {
        const preservedRatings = ratingsById.get(q.id);
        return preservedRatings ? { ...q, playerRatings: preservedRatings } : q;
      });
    }
    if (tableTerritories && tableTerritories.length > 0) {
      merged[STORAGE_KEYS.territories] = tableTerritories;
    }
    if (tableMessages && tableMessages.length > 0) {
      merged[STORAGE_KEYS.sysMsgs] = tableMessages;
    }
    if (tableLiveQuizzes && tableLiveQuizzes.length > 0) {
      const storeLiveQuizzes = Array.isArray(remote[STORAGE_KEYS.liveQuizzes])
        ? (remote[STORAGE_KEYS.liveQuizzes] as LiveQuizShow[])
        : [];
      const liveExtrasMap = new Map<
        string,
        {
          launchPin?: string;
          subtitle?: string;
          typographyPreset?: string;
          eventCrestUrl?: string;
        }
      >();
      for (const q of liveQuizzes) {
        if (q.launchPin || q.subtitle || q.typographyPreset || q.eventCrestUrl) {
          liveExtrasMap.set(q.id, {
            launchPin: q.launchPin,
            subtitle: q.subtitle,
            typographyPreset: q.typographyPreset,
            eventCrestUrl: q.eventCrestUrl,
          });
        }
      }
      for (const q of storeLiveQuizzes) {
        if (q.launchPin || q.subtitle || q.typographyPreset || q.eventCrestUrl) {
          const prev = liveExtrasMap.get(q.id) || {};
          liveExtrasMap.set(q.id, {
            launchPin: q.launchPin || prev.launchPin,
            subtitle: q.subtitle || prev.subtitle,
            typographyPreset: q.typographyPreset || prev.typographyPreset,
            eventCrestUrl: q.eventCrestUrl || prev.eventCrestUrl,
          });
        }
      }
      merged[STORAGE_KEYS.liveQuizzes] = tableLiveQuizzes.map((q) => {
        const ex = liveExtrasMap.get(q.id);
        return {
          ...q,
          launchPin: q.launchPin || ex?.launchPin || '1111',
          subtitle: q.subtitle !== undefined && q.subtitle !== '' ? q.subtitle : (ex?.subtitle || q.subtitle),
          typographyPreset: q.typographyPreset || ex?.typographyPreset || 'royal-serif',
          eventCrestUrl: q.eventCrestUrl !== undefined && q.eventCrestUrl !== '' ? q.eventCrestUrl : (ex?.eventCrestUrl || q.eventCrestUrl),
        };
      });
    }

    if (Object.keys(merged).length > 0) {
      applyRemoteStore(merged);
    }
    } finally {
      hydratingRef.current = false;
    }
  }, [applyRemoteStore]);

  const refreshUsersFromSupabase = useCallback(async (): Promise<DqrUser[]> => {
    const tableUsers = await loadUsersFromSupabaseTable();
    if (tableUsers && tableUsers.length > 0) {
      const withExtras = tableUsers.map((u) => {
        const existing = usersRef.current.find((x) => x.id === u.id);
        const mood =
          u.id in userMoodsRef.current
            ? userMoodsRef.current[u.id]
            : existing?.mood;
        const storedExtras = userExtrasRef.current[u.id];
        const profileAccent =
          storedExtras?.profileAccent !== undefined
            ? storedExtras.profileAccent
            : existing?.profileAccent;
        const openForDuel =
          storedExtras?.openForDuel !== undefined
            ? storedExtras.openForDuel
            : existing?.openForDuel;
        const duelStatusNote =
          storedExtras?.duelStatusNote !== undefined
            ? storedExtras.duelStatusNote
            : existing?.duelStatusNote;
        const ownedFrameIds =
          u.ownedFrameIds !== undefined
            ? u.ownedFrameIds
            : storedExtras?.ownedFrameIds ?? existing?.ownedFrameIds;
        const equippedFrameId =
          u.equippedFrameId !== undefined
            ? u.equippedFrameId
            : storedExtras?.equippedFrameId ?? existing?.equippedFrameId;
        const showcaseStats =
          u.showcaseStats !== undefined
            ? u.showcaseStats
            : storedExtras?.showcaseStats ?? existing?.showcaseStats;
        const showcasePattern =
          u.showcasePattern !== undefined
            ? u.showcasePattern
            : storedExtras?.showcasePattern ?? existing?.showcasePattern;
        const ownedBannerIds =
          u.ownedBannerIds !== undefined
            ? u.ownedBannerIds
            : storedExtras?.ownedBannerIds ?? existing?.ownedBannerIds;
        const equippedBannerId =
          u.equippedBannerId !== undefined
            ? u.equippedBannerId
            : storedExtras?.equippedBannerId ?? existing?.equippedBannerId;
        const mottoText =
          u.mottoText !== undefined
            ? u.mottoText
            : storedExtras?.mottoText ?? existing?.mottoText;
        const spotlightPin =
          u.spotlightPin !== undefined
            ? u.spotlightPin
            : storedExtras?.spotlightPin ?? existing?.spotlightPin;
        const kickedAt =
          storedExtras?.kickedAt !== undefined
            ? storedExtras.kickedAt
            : existing?.kickedAt;
        const lastSeenAt =
          storedExtras?.lastSeenAt !== undefined
            ? storedExtras.lastSeenAt
            : existing?.lastSeenAt;
        return {
          ...u,
          ...(mood !== undefined ? { mood } : {}),
          ...(profileAccent !== undefined ? { profileAccent } : {}),
          ...(openForDuel !== undefined ? { openForDuel } : {}),
          ...(duelStatusNote !== undefined ? { duelStatusNote } : {}),
          ...(ownedFrameIds !== undefined ? { ownedFrameIds } : {}),
          ...(equippedFrameId !== undefined ? { equippedFrameId } : {}),
          ...(showcaseStats !== undefined ? { showcaseStats } : {}),
          ...(showcasePattern !== undefined ? { showcasePattern } : {}),
          ...(ownedBannerIds !== undefined ? { ownedBannerIds } : {}),
          ...(equippedBannerId !== undefined ? { equippedBannerId } : {}),
          ...(mottoText !== undefined ? { mottoText } : {}),
          ...(spotlightPin !== undefined ? { spotlightPin } : {}),
          ...(kickedAt !== undefined ? { kickedAt } : {}),
          ...(lastSeenAt !== undefined ? { lastSeenAt } : {}),
        };
      });
      applyRemoteStore({ [STORAGE_KEYS.users]: withExtras });
      return withExtras;
    }
    return usersRef.current;
  }, [applyRemoteStore]);

  const flushUsersNow = useCallback(
    async (nextUsers: DqrUser[], changedUser?: DqrUser) => {
      if (changedUser) {
        userWriteFenceRef.current[changedUser.id] = {
          xp: changedUser.xp,
          level: changedUser.level,
          streak: changedUser.streak,
          rankId: changedUser.rankId,
          expiresAt: Date.now() + 12000,
        };
      }
      const serialized = JSON.stringify(nextUsers);
      lastSyncedJsonRef.current[STORAGE_KEYS.users] = serialized;
      lastSyncedUsersJsonRef.current = serialized;
      try {
        localStorage.setItem(STORAGE_KEYS.users, serialized);
      } catch {
        // Ignore quota errors
      }
      if (!supabaseReadyRef.current) return;
      await Promise.all([
        changedUser
          ? upsertUserToSupabaseTable(changedUser)
          : syncUsersToSupabaseTable(nextUsers),
        saveStoreToSupabase(STORAGE_KEYS.users, nextUsers),
      ]);
    },
    []
  );

  // Hydrate shared state directly from Supabase tables + foreground/focus/poll + Realtime
  useEffect(() => {
    let active = true;
    (async () => {
      await hydrateFromSupabase();
      if (!active) return;
      supabaseHydratedRef.current = true;
      supabaseReadyRef.current = true;
      setSupabaseReady(true);
    })();

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void hydrateFromSupabase();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    const pollInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void hydrateFromSupabase();
      }
    }, 25000);

    const realtimeChannel = supabase
      .channel('dqr-live-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'dqr_app_store' },
        (payload) => {
          const row = payload.new as
            | { store_key?: string; payload?: unknown }
            | undefined;
          if (!row?.store_key || row.payload === undefined) return;
          // Dedicated tables stay authoritative over monolithic JSON copies,
          // except quizzes playerRatings which live in dqr_app_store until table schema includes them
          if (row.store_key === STORAGE_KEYS.quizzes && Array.isArray(row.payload)) {
            const incoming = row.payload as QuizRecord[];
            const ratingsById = new Map<string, Record<string, number>>();
            for (const item of incoming) {
              if (item.playerRatings && Object.keys(item.playerRatings).length > 0) {
                ratingsById.set(item.id, item.playerRatings);
              }
            }
            if (ratingsById.size > 0) {
              const patched = quizzesRef.current.map((q) => {
                const r = ratingsById.get(q.id);
                return r ? { ...q, playerRatings: r } : q;
              });
              applyRemoteStore({ [STORAGE_KEYS.quizzes]: patched });
            }
            return;
          }
          if (
            row.store_key === STORAGE_KEYS.users ||
            row.store_key === STORAGE_KEYS.quizzes ||
            row.store_key === STORAGE_KEYS.territories ||
            row.store_key === STORAGE_KEYS.sysMsgs
          ) {
            return;
          }
          applyRemoteStore({ [row.store_key]: row.payload });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'dqr_users' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as { id?: string } | undefined;
            if (!oldRow?.id) return;
            const filtered = usersRef.current.filter((u) => u.id !== oldRow.id);
            applyRemoteStore({ [STORAGE_KEYS.users]: filtered });
            return;
          }
          const newRow = payload.new as Record<string, unknown> | undefined;
          if (!newRow?.id) return;
          const mappedRaw = mapSupabaseRowToUser(newRow);
          const existingUser = usersRef.current.find((u) => u.id === mappedRaw.id);
          const preservedMood =
            mappedRaw.id in userMoodsRef.current
              ? userMoodsRef.current[mappedRaw.id]
              : existingUser?.mood;
          const storedExtras = userExtrasRef.current[mappedRaw.id];
          const preservedAccent =
            storedExtras?.profileAccent !== undefined
              ? storedExtras.profileAccent
              : existingUser?.profileAccent;
          const preservedOpenForDuel =
            storedExtras?.openForDuel !== undefined
              ? storedExtras.openForDuel
              : existingUser?.openForDuel;
          const preservedDuelNote =
            storedExtras?.duelStatusNote !== undefined
              ? storedExtras.duelStatusNote
              : existingUser?.duelStatusNote;
          const preservedOwnedFrames =
            mappedRaw.ownedFrameIds !== undefined
              ? mappedRaw.ownedFrameIds
              : storedExtras?.ownedFrameIds ?? existingUser?.ownedFrameIds;
          const preservedEquippedFrame =
            mappedRaw.equippedFrameId !== undefined
              ? mappedRaw.equippedFrameId
              : storedExtras?.equippedFrameId ?? existingUser?.equippedFrameId;
          const preservedShowcaseStats =
            mappedRaw.showcaseStats !== undefined
              ? mappedRaw.showcaseStats
              : storedExtras?.showcaseStats ?? existingUser?.showcaseStats;
          const preservedShowcasePattern =
            mappedRaw.showcasePattern !== undefined
              ? mappedRaw.showcasePattern
              : storedExtras?.showcasePattern ?? existingUser?.showcasePattern;
          const preservedKickedAt =
            storedExtras?.kickedAt !== undefined
              ? storedExtras.kickedAt
              : existingUser?.kickedAt;
          const mapped: DqrUser = {
            ...mappedRaw,
            ...(preservedMood !== undefined ? { mood: preservedMood } : {}),
            ...(preservedAccent !== undefined
              ? { profileAccent: preservedAccent }
              : {}),
            ...(preservedOpenForDuel !== undefined
              ? { openForDuel: preservedOpenForDuel }
              : {}),
            ...(preservedDuelNote !== undefined
              ? { duelStatusNote: preservedDuelNote }
              : {}),
            ...(preservedOwnedFrames !== undefined
              ? { ownedFrameIds: preservedOwnedFrames }
              : {}),
            ...(preservedEquippedFrame !== undefined
              ? { equippedFrameId: preservedEquippedFrame }
              : {}),
            ...(preservedShowcaseStats !== undefined
              ? { showcaseStats: preservedShowcaseStats }
              : {}),
            ...(preservedShowcasePattern !== undefined
              ? { showcasePattern: preservedShowcasePattern }
              : {}),
            ...(preservedKickedAt !== undefined
              ? { kickedAt: preservedKickedAt }
              : {}),
          };
          const nextUsers = existingUser
            ? usersRef.current.map((u) => (u.id === mapped.id ? mapped : u))
            : [...usersRef.current, mapped];
          applyRemoteStore({ [STORAGE_KEYS.users]: nextUsers });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'dqr_quizzes' },
        () => {
          void loadQuizzesFromSupabaseTable().then((list) => {
            if (list && list.length > 0) {
              const ratingsById = new Map<string, Record<string, number>>();
              for (const q of quizzesRef.current) {
                if (q.playerRatings && Object.keys(q.playerRatings).length > 0) {
                  ratingsById.set(q.id, q.playerRatings);
                }
              }
              const mergedList = list.map((q) => {
                const preserved = ratingsById.get(q.id);
                return preserved ? { ...q, playerRatings: preserved } : q;
              });
              applyRemoteStore({ [STORAGE_KEYS.quizzes]: mergedList });
            }
          });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'dqr_territories' },
        (payload) => {
          const newRow = payload.new as Record<string, unknown> | undefined;
          if (!newRow?.id) return;
          const mapped = mapSupabaseRowToTerritory(
            newRow,
            FALLBACK_TERRITORY_ICONS
          );
          setTerritories((prev) => {
            const exists = prev.some((t) => t.id === mapped.id);
            const next = exists
              ? prev.map((t) => (t.id === mapped.id ? mapped : t))
              : [...prev, mapped];
            const ser = JSON.stringify(next);
            lastSyncedJsonRef.current[STORAGE_KEYS.territories] = ser;
            lastSyncedTerritoriesJsonRef.current = ser;
            return next;
          });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'dqr_system_messages' },
        (payload) => {
          const newRow = payload.new as Record<string, unknown> | undefined;
          if (!newRow?.id) return;
          const mapped = mapSupabaseRowToSystemMessage(newRow);
          setSystemMessages((prev) => {
            const exists = prev.some((m) => m.id === mapped.id);
            const next = exists
              ? prev.map((m) => (m.id === mapped.id ? mapped : m))
              : [...prev, mapped];
            const ser = JSON.stringify(next);
            lastSyncedJsonRef.current[STORAGE_KEYS.sysMsgs] = ser;
            lastSyncedMessagesJsonRef.current = ser;
            return next;
          });
        }
      )
      .subscribe();

    const duelLiveChannel = supabase
      .channel('dqr-duel-live')
      .on('broadcast', { event: 'duel_sync' }, ({ payload }) => {
        if (!payload || typeof payload !== 'object') return;
        const p = payload as {
          duelMatches?: DuelMatch[];
          duelQuestions?: DuelQuestion[];
          duelConfig?: DuelConfig;
        };
        const patch: Record<string, unknown> = {};
        if (Array.isArray(p.duelMatches)) {
          patch[STORAGE_KEYS.duelMatches] = p.duelMatches;
        }
        if (Array.isArray(p.duelQuestions)) {
          patch[STORAGE_KEYS.duelQuestions] = p.duelQuestions;
        }
        if (p.duelConfig) {
          patch[STORAGE_KEYS.duelConfig] = p.duelConfig;
        }
        if (Object.keys(patch).length > 0) {
          applyRemoteStore(patch);
        }
      })
      .subscribe();
    duelBroadcastRef.current = duelLiveChannel;

    return () => {
      active = false;
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.clearInterval(pollInterval);
      duelBroadcastRef.current = null;
      void supabase.removeChannel(realtimeChannel);
      void supabase.removeChannel(duelLiveChannel);
    };
  }, [applyRemoteStore, hydrateFromSupabase]);

  // Refresh latest users right when login dialog opens
  useEffect(() => {
    if (loginOpen) {
      void refreshUsersFromSupabase();
    }
  }, [loginOpen, refreshUsersFromSupabase]);

  // Persist to localStorage & sync changed slices to Supabase dqr_app_store
  useEffect(() => {
    const entries: [string, unknown][] = [
      [STORAGE_KEYS.intro, introSettings],
      [STORAGE_KEYS.years, bsYears],
      [STORAGE_KEYS.quizzes, quizzes],
      [STORAGE_KEYS.gallery, gallery],
      [STORAGE_KEYS.users, users],
      [STORAGE_KEYS.ranks, ranks],
      [STORAGE_KEYS.levels, levelRanges],
      [STORAGE_KEYS.streaks, streakBands],
      [STORAGE_KEYS.titles, titles],
      [STORAGE_KEYS.auctions, auctions],
      [STORAGE_KEYS.pastWinners, pastWinners],
      [STORAGE_KEYS.certificates, certificates],
      [STORAGE_KEYS.territories, territories],
      [STORAGE_KEYS.newspaper, newspaper],
      [STORAGE_KEYS.newspaperArchive, newspaperArchive],
      [STORAGE_KEYS.sysConfig, systemConfig],
      [STORAGE_KEYS.sysMsgs, systemMessages],
      [STORAGE_KEYS.predictions, predictions],
      [STORAGE_KEYS.guidance, guidance],
      [STORAGE_KEYS.challenges, challenges],
      [STORAGE_KEYS.challengeClaims, challengeClaims],
      [STORAGE_KEYS.verdicts, verdicts],
      [STORAGE_KEYS.rivalries, rivalries],
      [STORAGE_KEYS.weeklyTrackers, weeklyTrackers],
      [STORAGE_KEYS.anonQuestions, anonQuestions],
      [STORAGE_KEYS.userQuotes, userQuotes],
      [STORAGE_KEYS.yearlyRecords, yearlyRecords],
      [STORAGE_KEYS.duelQuestions, duelQuestions],
      [STORAGE_KEYS.duelConfig, duelConfig],
      [STORAGE_KEYS.duelMatches, duelMatches],
      [STORAGE_KEYS.liveQuizzes, liveQuizzes],
      [STORAGE_KEYS.liveQuizConfig, liveQuizConfig],
      [STORAGE_KEYS.achievements, achievements],
      [STORAGE_KEYS.writtenWorksheets, writtenWorksheets],
      [STORAGE_KEYS.connectState, connectState],
    ];

    try {
      localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(currentUserId));
      localStorage.setItem(
        STORAGE_KEYS.dismissedDethrones,
        JSON.stringify(dismissedDethroneIds)
      );
      for (const [k, val] of entries) {
        localStorage.setItem(k, JSON.stringify(val));
      }
    } catch {
      // Ignore quota exceeded on large fallback assets
    }

    if (!supabaseReady || !supabaseHydratedRef.current) return;

    const timer = setTimeout(() => {
      for (const [k, val] of entries) {
        const serialized = JSON.stringify(val);
        if (lastSyncedJsonRef.current[k] !== serialized) {
          lastSyncedJsonRef.current[k] = serialized;
          void saveStoreToSupabase(k, val);
        }
      }

      const serializedUsers = JSON.stringify(users);
      if (lastSyncedUsersJsonRef.current !== serializedUsers) {
        lastSyncedUsersJsonRef.current = serializedUsers;
        void syncUsersToSupabaseTable(users);
      }

      const serializedQuizzes = JSON.stringify(quizzes);
      if (lastSyncedQuizzesJsonRef.current !== serializedQuizzes) {
        lastSyncedQuizzesJsonRef.current = serializedQuizzes;
        void syncQuizzesToSupabaseTable(quizzes);
      }

      const serializedTerritories = JSON.stringify(territories);
      if (lastSyncedTerritoriesJsonRef.current !== serializedTerritories) {
        lastSyncedTerritoriesJsonRef.current = serializedTerritories;
        void syncTerritoriesToSupabaseTable(territories);
      }

      const serializedMessages = JSON.stringify(systemMessages);
      if (lastSyncedMessagesJsonRef.current !== serializedMessages) {
        lastSyncedMessagesJsonRef.current = serializedMessages;
        void syncSystemMessagesToSupabaseTable(systemMessages);
      }

      const serializedLiveQuizzes = JSON.stringify(liveQuizzes);
      if (lastSyncedLiveQuizzesJsonRef.current !== serializedLiveQuizzes) {
        lastSyncedLiveQuizzesJsonRef.current = serializedLiveQuizzes;
        void syncLiveQuizzesToSupabaseTable(liveQuizzes);
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [
    supabaseReady,
    introSettings,
    bsYears,
    quizzes,
    gallery,
    users,
    currentUserId,
    ranks,
    levelRanges,
    streakBands,
    titles,
    achievements,
    writtenWorksheets,
    auctions,
    pastWinners,
    certificates,
    territories,
    newspaper,
    newspaperArchive,
    dismissedDethroneIds,
    systemConfig,
    systemMessages,
    predictions,
    guidance,
    challenges,
    challengeClaims,
    verdicts,
    rivalries,
    weeklyTrackers,
    anonQuestions,
    userQuotes,
    yearlyRecords,
    duelQuestions,
    duelConfig,
    duelMatches,
    liveQuizzes,
    liveQuizConfig,
    connectState,
  ]);

  // Track changes in XP earned (gains only), territories, streak, questions, rank, and completed challenges for active rivalries
  useEffect(() => {
    const nextUsersSnap: Record<
      string,
      { xp: number; rankId: string; streak: number; questions: number }
    > = {};
    const nextTerrCounts: Record<string, number> = {};
    for (const u of users) {
      nextUsersSnap[u.id] = {
        xp: u.xp,
        rankId: u.rankId,
        streak: u.streak,
        questions: parseQuestionsCount(u.reportCard?.totalQuestionsStudied),
      };
      nextTerrCounts[u.id] = countUserTerritories(u.id, territories);
    }

    const nextChalSnap: Record<string, string[]> = {};
    for (const c of challenges) {
      nextChalSnap[c.id] = [...c.completedByUserIds];
    }

    const currentSnap = {
      users: nextUsersSnap,
      territoryCounts: nextTerrCounts,
      challengeCompletions: nextChalSnap,
    };

    const isInitialOrHydration =
      !prevRivalSnapshotRef.current || skipNextRivalDiffRef.current;
    const prevSnap = prevRivalSnapshotRef.current;
    prevRivalSnapshotRef.current = currentSnap;
    if (skipNextRivalDiffRef.current) {
      skipNextRivalDiffRef.current = false;
    }

    // Update weekly trackers (ensure baseline, handle week rollover, and accumulate weekly gains)
    const currentWeekIso = getWeekStartIso(new Date());
    setWeeklyTrackers((prevTrackers) => {
      let changed = false;
      const nextTrackers: Record<string, UserWeeklyTracker> = { ...prevTrackers };

      for (const u of users) {
        const nextU = nextUsersSnap[u.id];
        const nextTerr = nextTerrCounts[u.id] ?? 0;
        const existing = nextTrackers[u.id];

        if (!existing) {
          nextTrackers[u.id] = createInitialWeeklyTracker(u, territories);
          changed = true;
          continue;
        }

        if (existing.activeWeek.weekStartIso !== currentWeekIso) {
          const archivedWeek = {
            ...existing.activeWeek,
            dismissedEndOfWeek: false,
          };
          nextTrackers[u.id] = {
            activeWeek: createFreshWeeklySummary(u, territories, currentWeekIso),
            completedWeeks: [archivedWeek, ...existing.completedWeeks].slice(0, 12),
          };
          changed = true;
          continue;
        }

        if (!isInitialOrHydration && prevSnap) {
          const prevU = prevSnap.users[u.id];
          const prevTerr = prevSnap.territoryCounts[u.id] ?? 0;
          const xpGain = prevU && nextU.xp > prevU.xp ? nextU.xp - prevU.xp : 0;
          const terrGain = nextTerr > prevTerr ? nextTerr - prevTerr : 0;

          if (
            xpGain > 0 ||
            terrGain > 0 ||
            existing.activeWeek.currentQuestions !== nextU.questions ||
            existing.activeWeek.currentStreak !== nextU.streak ||
            existing.activeWeek.currentTerritories !== nextTerr
          ) {
            nextTrackers[u.id] = {
              ...existing,
              activeWeek: {
                ...existing.activeWeek,
                xpEarned: existing.activeWeek.xpEarned + xpGain,
                currentQuestions: nextU.questions,
                currentStreak: nextU.streak,
                territoriesAcquired:
                  existing.activeWeek.territoriesAcquired + terrGain,
                currentTerritories: nextTerr,
              },
            };
            changed = true;
          }
        }
      }

      return changed ? nextTrackers : prevTrackers;
    });

    if (isInitialOrHydration || !prevSnap) {
      return;
    }

    const now = Date.now();
    const dateLabel = formatRivalDate(now);

    setRivalries((prevRivalries) => {
      let anyUpdated = false;
      const updated = prevRivalries.map((r) => {
        if (r.status !== 'active') return r;

        let nextReqEarned = r.requesterEarnedXp;
        let nextRecEarned = r.recipientEarnedXp;
        const newEvents: RivalHistoryEvent[] = [];

        const participants = [
          { id: r.requesterId, isRequester: true },
          { id: r.recipientId, isRequester: false },
        ];

        for (const part of participants) {
          const prevU = prevSnap.users[part.id];
          const nextU = nextUsersSnap[part.id];
          const userObj = users.find((u) => u.id === part.id);
          if (!prevU || !nextU || !userObj) continue;

          if (nextU.xp > prevU.xp) {
            const gained = nextU.xp - prevU.xp;
            if (part.isRequester) nextReqEarned += gained;
            else nextRecEarned += gained;
            newEvents.push({
              id: `rve-xp-${now}-${part.id}-${Math.random().toString(36).slice(2, 5)}`,
              timestamp: now,
              dateLabel,
              type: 'xp',
              actorUserId: part.id,
              title: `@${userObj.username} earned +${gained.toLocaleString()} XP`,
              detail: `${userObj.fullName} added +${gained.toLocaleString()} XP since the rivalry began.`,
            });
          }

          if (nextU.rankId !== prevU.rankId) {
            const oldRank = resolveRank(ranks, prevU.rankId)?.name || prevU.rankId;
            const newRank = resolveRank(ranks, nextU.rankId)?.name || nextU.rankId;
            newEvents.push({
              id: `rve-rk-${now}-${part.id}`,
              timestamp: now,
              dateLabel,
              type: 'rank',
              actorUserId: part.id,
              title: `@${userObj.username} rank updated to ${newRank}`,
              detail: `Progressed from ${oldRank} to ${newRank}.`,
            });
          }

          if (nextU.streak !== prevU.streak) {
            newEvents.push({
              id: `rve-st-${now}-${part.id}`,
              timestamp: now,
              dateLabel,
              type: 'streak',
              actorUserId: part.id,
              title: `@${userObj.username} streak reached ${nextU.streak} days`,
              detail:
                nextU.streak > prevU.streak
                  ? `Consistency climbed from ${prevU.streak} to ${nextU.streak} days.`
                  : `Streak adjusted from ${prevU.streak} to ${nextU.streak} days.`,
            });
          }

          if (nextU.questions !== prevU.questions) {
            newEvents.push({
              id: `rve-qs-${now}-${part.id}`,
              timestamp: now,
              dateLabel,
              type: 'questions',
              actorUserId: part.id,
              title: `@${userObj.username} updated Questions Completed`,
              detail: `Report Card count changed from ${prevU.questions.toLocaleString()} to ${nextU.questions.toLocaleString()} questions.`,
            });
          }

          const prevTerr = prevSnap.territoryCounts[part.id] ?? 0;
          const nextTerr = nextTerrCounts[part.id] ?? 0;
          if (nextTerr !== prevTerr) {
            newEvents.push({
              id: `rve-tr-${now}-${part.id}`,
              timestamp: now,
              dateLabel,
              type: 'territory',
              actorUserId: part.id,
              title:
                nextTerr > prevTerr
                  ? `@${userObj.username} acquired a Territory`
                  : `@${userObj.username} territory standing shifted`,
              detail: `Territories held moved from ${prevTerr} to ${nextTerr}.`,
            });
          }

          for (const chl of challenges) {
            const wasDone = (prevSnap.challengeCompletions[chl.id] || []).includes(
              part.id
            );
            const isDone = chl.completedByUserIds.includes(part.id);
            if (!wasDone && isDone) {
              newEvents.push({
                id: `rve-ch-${now}-${part.id}-${chl.id}`,
                timestamp: now,
                dateLabel,
                type: 'challenge',
                actorUserId: part.id,
                title: `@${userObj.username} completed “${chl.title}”`,
                detail: `Verified System Challenge (+${chl.rewardXp.toLocaleString()} XP reward).`,
              });
            }
          }
        }

        if (
          newEvents.length === 0 &&
          nextReqEarned === r.requesterEarnedXp &&
          nextRecEarned === r.recipientEarnedXp
        ) {
          return r;
        }

        anyUpdated = true;
        return {
          ...r,
          requesterEarnedXp: nextReqEarned,
          recipientEarnedXp: nextRecEarned,
          history: [...newEvents, ...r.history].slice(0, 100),
        };
      });

      return anyUpdated ? updated : prevRivalries;
    });
  }, [users, territories, challenges, ranks]);

  // Track browser network connectivity (online / offline events)
  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Periodic clock tick so relative Last Seen labels & stale fallback timers stay current
  useEffect(() => {
    const timer = window.setInterval(() => {
      setPresenceTick(Date.now());
    }, 15_000);
    return () => window.clearInterval(timer);
  }, []);

  // Global Supabase Realtime Presence channel for instant multi-device Online/Offline tracking
  useEffect(() => {
    if (!supabaseReady) return;
    const channel = supabase.channel('dqr-global-presence', {
      config: { presence: { key: presenceTabKeyRef.current } },
    });

    const syncPresence = () => {
      const state = channel.presenceState<{ userId?: string }>();
      const ids = new Set<string>();
      Object.values(state).forEach((entries) => {
        entries.forEach((entry) => {
          if (entry?.userId) ids.add(entry.userId);
        });
      });
      setLivePresenceIds(Array.from(ids));
      setPresenceReady(true);
    };

    channel
      .on('presence', { event: 'sync' }, syncPresence)
      .on('presence', { event: 'join' }, syncPresence)
      .on('presence', { event: 'leave' }, syncPresence)
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          if (currentUserId && browserOnline) {
            void channel.track({
              userId: currentUserId,
              onlineAt: Date.now(),
            });
          } else {
            void channel.untrack();
          }
          syncPresence();
        }
      });

    return () => {
      void channel.untrack();
      void supabase.removeChannel(channel);
    };
  }, [supabaseReady, currentUserId, browserOnline]);

  // 20-second presence heartbeat & tab-close keepalive offline cleanup
  useEffect(() => {
    if (!currentUserId) return;

    const sendHeartbeat = () => {
      if (!navigator.onLine) return;
      const now = Date.now();
      const prevExtra = userExtrasRef.current[currentUserId] || {};
      const nextExtrasMap = {
        ...userExtrasRef.current,
        [currentUserId]: { ...prevExtra, lastSeenAt: now },
      };
      userExtrasRef.current = nextExtrasMap;
      const serializedExtras = JSON.stringify(nextExtrasMap);
      lastSyncedJsonRef.current[STORAGE_KEYS.userExtras] = serializedExtras;
      try {
        localStorage.setItem(STORAGE_KEYS.userExtras, serializedExtras);
      } catch {
        // Ignore quota errors
      }
      if (supabaseReadyRef.current) {
        void saveStoreToSupabase(STORAGE_KEYS.userExtras, nextExtrasMap);
      }
      const existing = usersRef.current.find((u) => u.id === currentUserId);
      if (
        existing &&
        (!existing.isOnline ||
          existing.lastLoggedIn !== 'Online now' ||
          now - (existing.lastSeenAt || 0) >= 18_000)
      ) {
        const updatedUser: DqrUser = {
          ...existing,
          isOnline: true,
          lastLoggedIn: 'Online now',
          lastSeenAt: now,
        };
        const nextUsers = usersRef.current.map((u) =>
          u.id === currentUserId ? updatedUser : u
        );
        usersRef.current = nextUsers;
        setUsers(nextUsers);
        if (supabaseReadyRef.current) {
          void upsertUserToSupabaseTable(updatedUser);
        }
      }
    };

    const handleMarkOfflineUnload = () => {
      const now = Date.now();
      const label = formatRelativeLastSeen(now);
      markUserOfflineKeepalive(currentUserId, label);
    };

    const handleVisibilityResume = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        sendHeartbeat();
      }
    };

    if (browserOnline) {
      sendHeartbeat();
    }

    const heartbeatTimer = window.setInterval(sendHeartbeat, 20_000);
    window.addEventListener('pagehide', handleMarkOfflineUnload);
    window.addEventListener('beforeunload', handleMarkOfflineUnload);
    document.addEventListener('visibilitychange', handleVisibilityResume);

    return () => {
      window.clearInterval(heartbeatTimer);
      window.removeEventListener('pagehide', handleMarkOfflineUnload);
      window.removeEventListener('beforeunload', handleMarkOfflineUnload);
      document.removeEventListener('visibilitychange', handleVisibilityResume);
    };
  }, [currentUserId, browserOnline]);

  const livePresenceSet = useMemo(
    () => new Set(livePresenceIds),
    [livePresenceIds]
  );

  const effectiveUsers = useMemo(() => {
    const now = presenceTick;
    return users.map((u) => {
      const isSelf = Boolean(currentUserId && u.id === currentUserId);
      const lastSeen =
        u.lastSeenAt ?? userExtrasRef.current[u.id]?.lastSeenAt ?? 0;
      const hasFreshHeartbeat =
        lastSeen > 0 && now - lastSeen < PRESENCE_STALE_MS;

      let computedOnline = false;
      if (isSelf) {
        computedOnline = browserOnline;
      } else if (browserOnline) {
        if (presenceReady) {
          const justLoggedIn = lastSeen > 0 && now - lastSeen < 8000;
          computedOnline =
            livePresenceSet.has(u.id) || (Boolean(u.isOnline) && justLoggedIn);
        } else {
          computedOnline = Boolean(u.isOnline) && hasFreshHeartbeat;
        }
      }

      const computedLastSeen = computedOnline
        ? 'Online now'
        : lastSeen > 0
          ? formatRelativeLastSeen(lastSeen)
          : u.lastLoggedIn && u.lastLoggedIn !== 'Online now'
            ? u.lastLoggedIn
            : 'Offline';

      if (
        u.isOnline === computedOnline &&
        u.lastLoggedIn === computedLastSeen
      ) {
        return u;
      }
      return {
        ...u,
        isOnline: computedOnline,
        lastLoggedIn: computedLastSeen,
      };
    });
  }, [
    users,
    currentUserId,
    browserOnline,
    presenceReady,
    livePresenceSet,
    presenceTick,
  ]);

  const currentUser = currentUserId
    ? effectiveUsers.find((u) => u.id === currentUserId) || null
    : null;
  const isLoggedIn = Boolean(currentUser);
  const isAdmin = currentUser?.role === 'admin';

  const dethroneAlerts = currentUser
    ? computeUserDethroneAlerts(
        currentUser.id,
        territories,
        dismissedDethroneIds
      )
    : [];

  const handleDismissDethroneAlert = (eventId: string) => {
    setDismissedDethroneIds((prev) =>
      prev.includes(eventId) ? prev : [...prev, eventId]
    );
  };

  const unreadSystemReplies = currentUser
    ? systemMessages.filter(
        (m) => m.userId === currentUser.id && m.sender === 'system' && !m.readByUser
      ).length
    : 0;
  const incomingRivalRequests = currentUser
    ? rivalries.filter(
        (r) => r.status === 'pending' && r.recipientId === currentUser.id
      ).length
    : 0;
  const pendingChallengeClaimsCount = challengeClaims.filter(
    (cl) => cl.status === 'pending'
  ).length;
  const unclaimedChallenges = currentUser
    ? challenges.filter(
        (c) =>
          (c.targetUserId === 'all' || c.targetUserId === currentUser.id) &&
          !c.completedByUserIds.includes(currentUser.id) &&
          !challengeClaims.some(
            (cl) =>
              cl.challengeId === c.id &&
              cl.userId === currentUser.id &&
              cl.status === 'pending'
          )
      ).length
    : 0;
  const incomingDuelRequests = currentUser
    ? duelMatches.filter(
        (m) =>
          m.status === 'pending' &&
          m.opponentId === currentUser.id &&
          Date.now() < m.expiresAt
      ).length
    : 0;
  const systemAlertCount =
    unreadSystemReplies +
    incomingRivalRequests +
    unclaimedChallenges +
    incomingDuelRequests;

  const canLevelUp = currentUser
    ? currentUser.xp >= getXpCostForNextLevel(currentUser.level, levelRanges)
    : false;

  // Track yearly rank/level/fall/comeback stats for the December 31 Year-End Letter
  useEffect(() => {
    const year = new Date().getFullYear();
    const rankOrderById = new Map(ranks.map((r) => [r.id, r.order]));
    setYearlyRecords((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const u of users) {
        const key = `${year}:${u.id}`;
        const existing = next[key];
        if (!existing) {
          next[key] = {
            year,
            startRankId: u.rankId,
            startLevel: u.level,
            fallsCount: 0,
            comebacksCount: 0,
            lastStreak: u.streak,
            lastRankId: u.rankId,
            pendingComeback: false,
          };
          changed = true;
          continue;
        }
        const prevOrder = rankOrderById.get(existing.lastRankId) ?? 99;
        const currOrder = rankOrderById.get(u.rankId) ?? 99;
        const rankDropped = currOrder > prevOrder;
        const streakDropped =
          existing.lastStreak >= 2 && u.streak < existing.lastStreak;
        const rankImproved = currOrder < prevOrder;
        const streakRecovered = u.streak > existing.lastStreak;

        let fallsCount = existing.fallsCount;
        let comebacksCount = existing.comebacksCount;
        let pendingComeback = existing.pendingComeback;

        if (rankDropped || streakDropped) {
          fallsCount += 1;
          pendingComeback = true;
        } else if (pendingComeback && (rankImproved || streakRecovered)) {
          comebacksCount += 1;
          pendingComeback = false;
        }

        if (
          fallsCount !== existing.fallsCount ||
          comebacksCount !== existing.comebacksCount ||
          pendingComeback !== existing.pendingComeback ||
          u.streak !== existing.lastStreak ||
          u.rankId !== existing.lastRankId
        ) {
          next[key] = {
            ...existing,
            fallsCount,
            comebacksCount,
            pendingComeback,
            lastStreak: u.streak,
            lastRankId: u.rankId,
          };
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [users, ranks]);

  // Show Year-End Letter on December 31 if user refreshes while already signed in and hasn't dismissed today
  useEffect(() => {
    if (!currentUser || !isDecember31()) return;
    const yearKey = `${new Date().getFullYear()}:${currentUser.id}`;
    const seenMap = loadStored<Record<string, boolean>>(
      STORAGE_KEYS.yearEndSeen,
      {}
    );
    if (seenMap[yearKey]) return;
    setYearEndLetterData(
      buildYearEndLetterData(
        currentUser,
        quizzes,
        territories,
        ranks,
        bsYears,
        yearlyRecords,
        systemConfig.yearEndConfig
      )
    );
    setYearEndLetterOpen(true);
  }, [currentUser, quizzes, territories, ranks, bsYears, yearlyRecords, systemConfig.yearEndConfig]);

  // Rank-up & Title Unlock Fanfare Watcher (fires for real promotions & newly unlocked titles)
  useEffect(() => {
    if (!currentUser) {
      prevCelebrationRef.current = null;
      return;
    }
    if (hydratingRef.current) return;

    const prev = prevCelebrationRef.current;
    if (!prev || prev.userId !== currentUser.id) {
      prevCelebrationRef.current = {
        userId: currentUser.id,
        rankId: currentUser.rankId,
        ownedTitleIds: [...currentUser.ownedTitleIds],
      };
      return;
    }

    if (prev.rankId !== currentUser.rankId) {
      const oldRank = resolveRank(ranks, prev.rankId);
      const newRank = resolveRank(ranks, currentUser.rankId);
      if (oldRank && newRank && newRank.order < oldRank.order) {
        setFanfareEvent({
          kind: 'rank-up',
          rank: newRank,
          previousRankName: oldRank.name,
        });
      }
    } else {
      const newlyAddedTitleId = currentUser.ownedTitleIds.find(
        (tid) => !prev.ownedTitleIds.includes(tid)
      );
      if (newlyAddedTitleId) {
        const unlockedTitle = titles.find((t) => t.id === newlyAddedTitleId);
        if (unlockedTitle) {
          const fromAuction = auctions.some(
            (a) =>
              a.title.id === newlyAddedTitleId &&
              a.highestBidderId === currentUser.id
          );
          setFanfareEvent({
            kind: 'title-unlock',
            title: unlockedTitle,
            source: fromAuction
              ? 'auction'
              : unlockedTitle.isShopItem
                ? 'shop'
                : 'admin',
          });
        }
      }
    }

    prevCelebrationRef.current = {
      userId: currentUser.id,
      rankId: currentUser.rankId,
      ownedTitleIds: [...currentUser.ownedTitleIds],
    };
  }, [currentUser, ranks, titles, auctions]);

  // Daily Automation Day Rollover Tracker (Streak, XP & Questions Studied only unlock after daily question completion)
  useEffect(() => {
    if (!supabaseReady || hydratingRef.current || !currentUser || users.length === 0) {
      return;
    }
    const todayKey = getLocalDayKey();
    if (dailyAutoRanForDayRef.current === todayKey) return;

    const autoCfg = systemConfig.dailyAutomation;
    dailyAutoRanForDayRef.current = todayKey;

    if (!autoCfg || autoCfg.lastAutoStreakDay !== todayKey) {
      setSystemConfig((prev) => ({
        ...prev,
        dailyAutomation: {
          autoStreakEnabled: prev.dailyAutomation?.autoStreakEnabled ?? true,
          freezeAllStreaks: prev.dailyAutomation?.freezeAllStreaks ?? false,
          freezeAllXp: prev.dailyAutomation?.freezeAllXp ?? false,
          freezeAllQuestions: prev.dailyAutomation?.freezeAllQuestions ?? false,
          lastAutoStreakDay: todayKey,
          perUserRules: prev.dailyAutomation?.perUserRules ?? {},
        },
      }));
    }
  }, [supabaseReady, currentUser, users.length, systemConfig.dailyAutomation]);

  // Enforce Admin remote session kick: immediately terminate session & prompt re-login
  useEffect(() => {
    if (!currentUser) return;
    if (
      typeof currentUser.kickedAt === 'number' &&
      currentUser.kickedAt > sessionLoginAtRef.current
    ) {
      setCurrentUserId(null);
      setLiveQuizUnlocked(false);
      setPendingTab(null);
      setDailyGreeting(null);
      setYearEndLetterOpen(false);
      setActiveTab('home');
      setLoginOpen(true);
      pushToast(
        'Your session was terminated by Administration. Please sign in again.',
        'rose'
      );
    }
  }, [currentUser]);

  // Feature Upgrade 1: Auto-Milestone Achievement Engine
  useEffect(() => {
    if (hydratingRef.current || !supabaseHydratedRef.current) return;
    const ruleAchs = achievements.filter(
      (a) => a.autoRule && a.autoRule.threshold > 0
    );
    if (ruleAchs.length === 0) return;

    const pendingPatches: { userId: string; addedIds: string[] }[] = [];
    for (const u of users) {
      const toAdd: string[] = [];
      for (const ach of ruleAchs) {
        if (!ach.autoRule || u.achievementIds.includes(ach.id)) continue;
        const val =
          ach.autoRule.metric === 'streak'
            ? u.streak
            : ach.autoRule.metric === 'level'
              ? u.level
              : ach.autoRule.metric === 'xp'
                ? u.xp
                : parseQuestionsCount(u.reportCard?.totalQuestionsStudied);
        if (val >= ach.autoRule.threshold) {
          toAdd.push(ach.id);
        }
      }
      if (toAdd.length > 0) {
        pendingPatches.push({ userId: u.id, addedIds: toAdd });
      }
    }

    if (pendingPatches.length === 0) return;
    const patchMap = new Map(pendingPatches.map((p) => [p.userId, p.addedIds]));
    const nextUsers = usersRef.current.map((u) => {
      const addIds = patchMap.get(u.id);
      if (!addIds) return u;
      return {
        ...u,
        achievementIds: [...new Set([...u.achievementIds, ...addIds])],
      };
    });
    usersRef.current = nextUsers;
    setUsers(nextUsers);
    void flushUsersNow(nextUsers);

    if (currentUserId && patchMap.has(currentUserId)) {
      const unlockedFirst = achievements.find(
        (a) => a.id === patchMap.get(currentUserId)?.[0]
      );
      if (unlockedFirst) {
        pushToast(
          `Milestone Unlocked: ${unlockedFirst.icon} ${unlockedFirst.title}!`,
          'gold'
        );
      }
    }
  }, [users, achievements, currentUserId, flushUsersNow]);

  // Ensure non-admins / logged-out users cannot remain on gated tabs
  useEffect(() => {
    const loginRequiredTabs: MainTab[] = [
      'ascension',
      'territories',
      'system',
      'extra-enjoy',
      'connect',
    ];
    if (
      !isLoggedIn &&
      (loginRequiredTabs.includes(activeTab) || activeTab === 'admin')
    ) {
      setActiveTab('home');
    } else if (activeTab === 'admin' && !isAdmin) {
      setActiveTab('home');
    }
  }, [activeTab, isLoggedIn, isAdmin]);

  const navigateTo = (tab: MainTab) => {
    setMobileMenuOpen(false);
    const loginRequiredTabs: MainTab[] = [
      'ascension',
      'territories',
      'system',
      'extra-enjoy',
      'connect',
    ];
    if (loginRequiredTabs.includes(tab) && !isLoggedIn) {
      setPendingTab(tab);
      setLoginOpen(true);
      return;
    }
    if (tab === 'admin' && !isAdmin) {
      if (!isLoggedIn) {
        setPendingTab(tab);
        setLoginOpen(true);
      }
      return;
    }
    if (tab === 'extra-enjoy') {
      setExtraSubTab('question-form');
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    return () => {
      if (goodbyeTimerRef.current !== null) {
        window.clearTimeout(goodbyeTimerRef.current);
      }
    };
  }, []);

  const handleLogout = () => {
    const departingName = currentUser
      ? currentUser.username || currentUser.fullName
      : null;
    if (currentUser) {
      const now = Date.now();
      handleUpdateUserAny(currentUser.id, {
        isOnline: false,
        openForDuel: false,
        lastLoggedIn: formatRelativeLastSeen(now),
        lastSeenAt: 0,
      });
    }
    setCurrentUserId(null);
    setLiveQuizUnlocked(false);
    setPendingTab(null);
    setDailyGreeting(null);
    setYearEndLetterOpen(false);
    if (
      activeTab === 'ascension' ||
      activeTab === 'territories' ||
      activeTab === 'system' ||
      activeTab === 'extra-enjoy' ||
      activeTab === 'connect' ||
      activeTab === 'admin'
    ) {
      setActiveTab('home');
    }
    if (departingName) {
      setGoodbyeUsername(departingName);
      if (goodbyeTimerRef.current !== null) {
        window.clearTimeout(goodbyeTimerRef.current);
      }
      goodbyeTimerRef.current = window.setTimeout(() => {
        setGoodbyeUsername(null);
        goodbyeTimerRef.current = null;
      }, 5600);
    }
    pushToast('Signed out of DQR.', 'gold');
  };

  /* ---- HANDLERS ---- */
  const handleSaveQuiz = (quiz: QuizRecord) => {
    setQuizzes((prev) => {
      const exists = prev.some((q) => q.id === quiz.id);
      return exists
        ? prev.map((q) => (q.id === quiz.id ? quiz : q))
        : [quiz, ...prev];
    });
    if (supabaseReadyRef.current) {
      void upsertQuizToSupabaseTable(quiz);
    }
    pushToast('Quiz record saved & synced.', 'gold');
  };

  const handleRemovePlayerFromQuiz = (quizId: string, playerName: string) => {
    setQuizzes((prev) =>
      prev.map((q) => {
        if (q.id !== quizId) return q;
        const targetLower = playerName.trim().toLowerCase();
        const nextRatings = q.playerRatings ? { ...q.playerRatings } : undefined;
        if (nextRatings) {
          for (const key of Object.keys(nextRatings)) {
            if (key.trim().toLowerCase() === targetLower) {
              delete nextRatings[key];
            }
          }
        }
        return {
          ...q,
          players: q.players.filter((p) => p !== playerName),
          ...(nextRatings ? { playerRatings: nextRatings } : {}),
        };
      })
    );
  };

  const handleUpdateUserAny = (userId: string, patch: Partial<DqrUser>) => {
    if ('mood' in patch) {
      const nextMoods = {
        ...userMoodsRef.current,
        [userId]: patch.mood ?? null,
      };
      userMoodsRef.current = nextMoods;
      const serializedMoods = JSON.stringify(nextMoods);
      lastSyncedJsonRef.current[STORAGE_KEYS.userMoods] = serializedMoods;
      try {
        localStorage.setItem(STORAGE_KEYS.userMoods, serializedMoods);
      } catch {
        // Ignore quota errors
      }
      if (supabaseReadyRef.current) {
        void saveStoreToSupabase(STORAGE_KEYS.userMoods, nextMoods);
      }
    }
    if (
      'profileAccent' in patch ||
      'openForDuel' in patch ||
      'duelStatusNote' in patch ||
      'ownedFrameIds' in patch ||
      'equippedFrameId' in patch ||
      'showcaseStats' in patch ||
      'showcasePattern' in patch ||
      'ownedBannerIds' in patch ||
      'equippedBannerId' in patch ||
      'mottoText' in patch ||
      'spotlightPin' in patch ||
      'kickedAt' in patch ||
      'lastSeenAt' in patch
    ) {
      const prevExtras = userExtrasRef.current[userId] || {};
      const nextExtrasEntry: StoredUserExtras = {
        ...prevExtras,
        ...('profileAccent' in patch
          ? { profileAccent: patch.profileAccent ?? null }
          : {}),
        ...('openForDuel' in patch
          ? { openForDuel: Boolean(patch.openForDuel) }
          : {}),
        ...('duelStatusNote' in patch
          ? { duelStatusNote: patch.duelStatusNote ?? '' }
          : {}),
        ...('ownedFrameIds' in patch
          ? { ownedFrameIds: patch.ownedFrameIds ?? [] }
          : {}),
        ...('equippedFrameId' in patch
          ? { equippedFrameId: patch.equippedFrameId ?? null }
          : {}),
        ...('showcaseStats' in patch
          ? { showcaseStats: patch.showcaseStats }
          : {}),
        ...('showcasePattern' in patch
          ? { showcasePattern: patch.showcasePattern }
          : {}),
        ...('ownedBannerIds' in patch
          ? { ownedBannerIds: patch.ownedBannerIds ?? [] }
          : {}),
        ...('equippedBannerId' in patch
          ? { equippedBannerId: patch.equippedBannerId ?? null }
          : {}),
        ...('mottoText' in patch
          ? { mottoText: (patch.mottoText ?? '').slice(0, 60) }
          : {}),
        ...('spotlightPin' in patch
          ? { spotlightPin: patch.spotlightPin ?? null }
          : {}),
        ...('kickedAt' in patch ? { kickedAt: patch.kickedAt } : {}),
        ...('lastSeenAt' in patch ? { lastSeenAt: patch.lastSeenAt } : {}),
      };
      const nextExtrasMap = {
        ...userExtrasRef.current,
        [userId]: nextExtrasEntry,
      };
      userExtrasRef.current = nextExtrasMap;
      const serializedExtras = JSON.stringify(nextExtrasMap);
      lastSyncedJsonRef.current[STORAGE_KEYS.userExtras] = serializedExtras;
      try {
        localStorage.setItem(STORAGE_KEYS.userExtras, serializedExtras);
      } catch {
        // Ignore quota errors
      }
      if (supabaseReadyRef.current) {
        void saveStoreToSupabase(STORAGE_KEYS.userExtras, nextExtrasMap);
      }
    }
    let changedUser: DqrUser | undefined;
    const nextUsers = usersRef.current.map((u) => {
      if (u.id !== userId) return u;
      changedUser = { ...u, ...patch };
      return changedUser;
    });
    usersRef.current = nextUsers;
    setUsers(nextUsers);
    void flushUsersNow(nextUsers, changedUser);
  };

  const handleKickUserSession = (userId: string) => {
    const target = usersRef.current.find((u) => u.id === userId);
    if (!target) return;
    const kickedAt = Date.now();
    handleUpdateUserAny(userId, {
      kickedAt,
      isOnline: false,
      openForDuel: false,
      lastLoggedIn: formatRelativeLastSeen(kickedAt),
      lastSeenAt: 0,
    });
    pushToast(
      `Session kicked for @${target.username}. They must log in again.`,
      'gold'
    );
  };

  const handleCreateUser = (
    newUser: Omit<DqrUser, 'id' | 'createdAt'>
  ): string | null => {
    if (
      usersRef.current.some(
        (u) => u.username.toLowerCase() === newUser.username.toLowerCase()
      )
    ) {
      return `Username "${newUser.username}" already exists.`;
    }
    const created: DqrUser = {
      ...newUser,
      id: `usr-${Date.now()}`,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    const nextUsers = [...usersRef.current, created];
    usersRef.current = nextUsers;
    setUsers(nextUsers);
    void flushUsersNow(nextUsers, created);
    pushToast(`Account @${created.username} created & synced.`, 'gold');
    return null;
  };

  const handleLevelUp = (userId: string, xpCost: number) => {
    const now = Date.now();
    if ((levelUpLockRef.current[userId] || 0) > now) return;
    const u = usersRef.current.find((x) => x.id === userId);
    if (!u || u.xp < xpCost) return;
    levelUpLockRef.current[userId] = now + 450;
    let updatedUser: DqrUser | undefined;
    const nextUsers = usersRef.current.map((item) => {
      if (item.id === userId && item.xp >= xpCost) {
        updatedUser = {
          ...item,
          xp: item.xp - xpCost,
          level: item.level + 1,
        };
        return updatedUser;
      }
      return item;
    });
    if (!updatedUser) return;
    userWriteFenceRef.current[userId] = {
      xp: updatedUser.xp,
      level: updatedUser.level,
      streak: updatedUser.streak,
      rankId: updatedUser.rankId,
      expiresAt: now + 12000,
    };
    usersRef.current = nextUsers;
    setUsers(nextUsers);
    void flushUsersNow(nextUsers, updatedUser);
    pushToast(`Level up complete! Reached Level ${updatedUser.level}.`, 'gold');
  };

  const handleBuyTitle = (userId: string, title: TitleItem): string | null => {
    const u = users.find((x) => x.id === userId);
    if (!u) return 'User not found.';
    if (u.ownedTitleIds.includes(title.id)) return 'Already owned.';
    if (u.xp < title.priceXp) return 'Not enough XP.';
    handleUpdateUserAny(userId, {
      xp: u.xp - title.priceXp,
      ownedTitleIds: [...u.ownedTitleIds, title.id],
      equippedTitleId: title.id,
    });
    pushToast(`Unlocked title: ${title.name}`, 'gold');
    return null;
  };

  const handleBuyAvatarFrame = (
    userId: string,
    frame: AvatarFrameItem
  ): string | null => {
    const u = users.find((x) => x.id === userId);
    if (!u) return 'User not found.';
    const owned = u.ownedFrameIds || [];
    if (owned.includes(frame.id)) return 'Frame already unlocked.';
    if (u.xp < frame.priceXp) return 'Not enough XP.';
    handleUpdateUserAny(userId, {
      xp: u.xp - frame.priceXp,
      ownedFrameIds: [...owned, frame.id],
      equippedFrameId: frame.id,
    });
    if (currentUser?.id === userId) {
      setFanfareEvent({ kind: 'frame-unlock', frame });
    }
    pushToast(`Unlocked Avatar Frame: ${frame.name}`, 'gold');
    return null;
  };

  const handleEquipAvatarFrame = (userId: string, frameId: string | null) => {
    handleUpdateUserAny(userId, { equippedFrameId: frameId });
    pushToast(
      frameId ? 'Avatar frame equipped.' : 'Avatar frame unequipped.',
      'gold'
    );
  };

  const handleBuyShowcaseBanner = (
    userId: string,
    banner: ShowcaseBannerDef
  ): string | null => {
    const u = usersRef.current.find((x) => x.id === userId);
    if (!u) return 'User not found.';
    const owned = u.ownedBannerIds || [];
    if (owned.includes(banner.id) || banner.priceXp === 0) {
      handleUpdateUserAny(userId, {
        ownedBannerIds: owned.includes(banner.id) ? owned : [...owned, banner.id],
        equippedBannerId: banner.id,
      });
      pushToast(`Equipped Showcase Banner: ${banner.name}`, 'gold');
      return null;
    }
    if (u.xp < banner.priceXp) return 'Not enough XP.';
    handleUpdateUserAny(userId, {
      xp: u.xp - banner.priceXp,
      ownedBannerIds: [...owned, banner.id],
      equippedBannerId: banner.id,
    });
    pushToast(`Unlocked Showcase Banner: ${banner.name}`, 'gold');
    return null;
  };

  const handleToggleEquipAchievement = (userId: string, achId: string) => {
    const u = users.find((x) => x.id === userId);
    if (!u) return;
    const exists = u.equippedAchievementIds.includes(achId);
    let next: string[];
    if (exists) {
      next = u.equippedAchievementIds.filter((id) => id !== achId);
    } else {
      next = [...u.equippedAchievementIds, achId].slice(-2); // max 2 equipped
    }
    handleUpdateUserAny(userId, { equippedAchievementIds: next });
  };

  const handlePlaceBid = (
    auctionId: string,
    userId: string,
    amount: number
  ): string | null => {
    const u = users.find((x) => x.id === userId);
    const auc = auctions.find((a) => a.id === auctionId);
    if (!u || !auc) return 'Auction unavailable.';
    if (auc.settled || auc.endsAt <= Date.now()) return 'Auction has ended.';
    const minReq =
      auc.highestBidderId === null ? auc.startingBid : auc.currentBid + 1;
    if (amount < minReq) return `Bid must be at least ${minReq} XP.`;
    if (u.xp < amount) return 'Insufficient XP balance.';

    setAuctions((prev) =>
      prev.map((a) =>
        a.id === auctionId
          ? {
              ...a,
              currentBid: amount,
              highestBidderId: u.id,
              highestBidderName: u.fullName,
              endsAt: a.endsAt + 10_000, // +10 seconds on every new bid
              bids: [
                ...a.bids,
                {
                  userId: u.id,
                  username: u.username,
                  fullName: u.fullName,
                  amount,
                  timestamp: Date.now(),
                },
              ],
            }
          : a
      )
    );
    pushToast(`Placed ${amount} XP bid!`, 'gold');
    return null;
  };

  const handleSettleAuction = (auctionId: string) => {
    const auc = auctions.find((a) => a.id === auctionId);
    if (!auc || auc.settled || !auc.highestBidderId) return;
    const winner = users.find((u) => u.id === auc.highestBidderId);
    if (!winner) return;

    // Add title to catalog if not already there
    if (!titles.some((t) => t.id === auc.title.id)) {
      setTitles((prev) => [auc.title, ...prev]);
    }
    handleUpdateUserAny(winner.id, {
      xp: Math.max(0, winner.xp - auc.currentBid),
      ownedTitleIds: Array.from(
        new Set([...winner.ownedTitleIds, auc.title.id])
      ),
      equippedTitleId: auc.title.id,
    });
    setAuctions((prev) =>
      prev.map((a) => (a.id === auctionId ? { ...a, settled: true } : a))
    );
    pushToast(
      `Auction settled: "${auc.title.name}" awarded to ${winner.fullName} for ${auc.currentBid.toLocaleString()} XP!`,
      'gold'
    );
  };

  const handleSettleAuctionRef = useRef(handleSettleAuction);
  handleSettleAuctionRef.current = handleSettleAuction;

  // Live 1s Auction Auto-Settle watcher
  const hasUnsettledAuctions = auctions.some((a) => !a.settled);
  useEffect(() => {
    if (!hasUnsettledAuctions) return;
    const settleExpired = () => {
      const nowMs = Date.now();
      const expired = auctions.filter((a) => !a.settled && a.endsAt <= nowMs);
      if (expired.length === 0) return;
      const zeroBidIds: string[] = [];
      for (const auc of expired) {
        if (auc.highestBidderId) {
          handleSettleAuctionRef.current(auc.id);
        } else {
          zeroBidIds.push(auc.id);
        }
      }
      if (zeroBidIds.length > 0) {
        setAuctions((prev) =>
          prev.map((a) =>
            zeroBidIds.includes(a.id) ? { ...a, settled: true } : a
          )
        );
      }
    };
    settleExpired();
    const id = window.setInterval(settleExpired, 1000);
    return () => window.clearInterval(id);
  }, [auctions, hasUnsettledAuctions]);

  // Clear outbid alerts when user changes
  useEffect(() => {
    setOutbidAlerts([]);
  }, [currentUserId]);

  // Outbid watcher: notify logged-in user when someone overtakes their top bid
  useEffect(() => {
    const prevMap = prevAuctionLeadersRef.current;
    const nextMap: Record<
      string,
      { highestBidderId: string | null; currentBid: number }
    > = {};

    for (const auc of auctions) {
      nextMap[auc.id] = {
        highestBidderId: auc.highestBidderId,
        currentBid: auc.currentBid,
      };
      const prevLeader = prevMap[auc.id];
      if (
        !hydratingRef.current &&
        currentUserId &&
        prevLeader &&
        prevLeader.highestBidderId === currentUserId &&
        auc.highestBidderId &&
        auc.highestBidderId !== currentUserId &&
        !auc.settled
      ) {
        const bidderName = auc.highestBidderName || 'Another contender';
        pushToast(
          `Outbid on "${auc.title.name}" by ${bidderName} (${auc.currentBid.toLocaleString()} XP)!`,
          'rose'
        );
        setOutbidAlerts((prev) => [
          {
            auctionId: auc.id,
            titleName: auc.title.name,
            newBid: auc.currentBid,
            bidderName,
          },
          ...prev.filter((x) => x.auctionId !== auc.id),
        ]);
      } else if (auc.settled || auc.highestBidderId === currentUserId) {
        setOutbidAlerts((prev) =>
          prev.some((x) => x.auctionId === auc.id)
            ? prev.filter((x) => x.auctionId !== auc.id)
            : prev
        );
      }
    }
    prevAuctionLeadersRef.current = nextMap;
  }, [auctions, currentUserId]);

  const handleSubmitTerritoryAttempt = (
    territoryId: string,
    userId: string,
    score: number,
    completionSeconds?: number
  ): {
    tookOver: boolean;
    message: string;
    submittedAtLabel?: string;
    completionSeconds?: number;
  } => {
    const ter = territories.find((t) => t.id === territoryId);
    const challenger = users.find((u) => u.id === userId);
    if (!ter || !challenger) {
      return { tookOver: false, message: 'Territory unavailable.' };
    }

    const tookOver = score > ter.highestScore;
    const nowTs = Date.now();
    const nowDate = new Date(nowTs);
    const submittedAtLabel = `${nowDate.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
    })}, ${nowDate.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;

    const nextAttempted = Array.from(
      new Set([...ter.attemptedUserIds, userId])
    );
    const updatedTer: Territory = !tookOver
      ? { ...ter, attemptedUserIds: nextAttempted }
      : {
          ...ter,
          currentHolderUserId: challenger.id,
          currentHolderName: challenger.fullName,
          highestScore: score,
          wonOn: submittedAtLabel,
          attemptedUserIds: nextAttempted,
          history: [
            {
              id: `th-${nowTs}`,
              holderUserId: challenger.id,
              holderName: challenger.fullName,
              score,
              totalQuestions: ter.questions.length,
              dateLabel: submittedAtLabel,
              submittedAt: nowTs,
              completionSeconds,
              result: 'Current' as const,
            },
            ...ter.history.map((h) => ({
              ...h,
              result: 'Defeated' as const,
            })),
          ].slice(0, 10),
        };

    setTerritories((prev) =>
      prev.map((t) => (t.id === territoryId ? updatedTer : t))
    );

    if (supabaseReadyRef.current) {
      void upsertTerritoryToSupabaseTable(updatedTer);
    }

    if (tookOver) {
      pushToast(`Captured ${ter.name}!`, 'gold');
    } else {
      pushToast('Territory attempt recorded.', 'blue');
    }

    return tookOver
      ? {
          tookOver: true,
          message: `You defeated the previous score (${ter.highestScore}/${ter.questions.length}) and seized ${ter.name}! (+100 Power)`,
          submittedAtLabel,
          completionSeconds,
        }
      : {
          tookOver: false,
          message: `${ter.currentHolderName || 'The holder'} keeps control (${ter.highestScore}/${ter.questions.length}). Strictly higher score is required.`,
          submittedAtLabel,
          completionSeconds,
        };
  };

  const handleSendSystemMessage = (userId: string, text: string) => {
    const newMsg: SystemMessage = {
      id: `smsg-${Date.now()}`,
      userId,
      sender: 'user',
      text,
      createdAt: Date.now(),
      readByAdmin: false,
      readByUser: true,
    };
    setSystemMessages((prev) => [...prev, newMsg]);
    if (supabaseReadyRef.current) {
      void upsertSystemMessageToSupabaseTable(newMsg);
    }
    pushToast('Message transmitted to System.', 'blue');
  };

  const handleAdminReplyMessage = (userId: string, text: string) => {
    const replyMsg: SystemMessage = {
      id: `smsg-${Date.now()}`,
      userId,
      sender: 'system',
      text,
      createdAt: Date.now(),
      readByAdmin: true,
      readByUser: false,
    };
    setSystemMessages((prev) => [
      ...prev.map((m) =>
        m.userId === userId ? { ...m, readByAdmin: true } : m
      ),
      replyMsg,
    ]);
    if (supabaseReadyRef.current) {
      void upsertSystemMessageToSupabaseTable(replyMsg);
    }
  };

  const handleMarkMessagesRead = (userId: string) => {
    setSystemMessages((prev) =>
      prev.map((m) =>
        m.userId === userId && m.sender === 'system'
          ? { ...m, readByUser: true }
          : m
      )
    );
  };

  const handleClaimChallenge = (
    challengeId: string,
    userId: string,
    note?: string
  ) => {
    const chl = challenges.find((c) => c.id === challengeId);
    const u = usersRef.current.find((x) => x.id === userId);
    if (!chl || !u || chl.completedByUserIds.includes(userId)) return;

    const alreadyPending = challengeClaims.some(
      (cl) =>
        cl.challengeId === challengeId &&
        cl.userId === userId &&
        cl.status === 'pending'
    );
    if (alreadyPending) {
      pushToast('Claim is already pending Admin verification.', 'blue');
      return;
    }

    const request: ChallengeClaimRequest = {
      id: `claim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      challengeId,
      userId,
      submittedAt: Date.now(),
      note: note?.trim() || undefined,
      status: 'pending',
    };
    setChallengeClaims((prev) => [request, ...prev]);
    pushToast(
      `Claim submitted for “${chl.title}”. Awaiting Admin verification.`,
      'blue'
    );
  };

  const handleReviewChallengeClaim = (
    claimId: string,
    decision: 'approved' | 'rejected',
    adminNote?: string
  ) => {
    const targetClaim = challengeClaims.find((cl) => cl.id === claimId);
    if (!targetClaim || targetClaim.status !== 'pending') return;

    const chl = challenges.find((c) => c.id === targetClaim.challengeId);
    const targetUser = usersRef.current.find((u) => u.id === targetClaim.userId);

    setChallengeClaims((prev) =>
      prev.map((cl) =>
        cl.id === claimId
          ? {
              ...cl,
              status: decision,
              reviewedAt: Date.now(),
              reviewedByUserId: currentUser?.id,
              adminNote: adminNote?.trim() || undefined,
            }
          : cl
      )
    );

    if (decision === 'approved') {
      if (chl && !chl.completedByUserIds.includes(targetClaim.userId)) {
        setChallenges((prev) =>
          prev.map((c) =>
            c.id === chl.id
              ? {
                  ...c,
                  completedByUserIds: c.completedByUserIds.includes(
                    targetClaim.userId
                  )
                    ? c.completedByUserIds
                    : [...c.completedByUserIds, targetClaim.userId],
                }
              : c
          )
        );
      }
      if (targetUser && chl) {
        handleUpdateUserAny(targetUser.id, {
          xp: targetUser.xp + chl.rewardXp,
        });
        pushToast(
          `Verified ${targetUser.fullName} · Awarded +${chl.rewardXp} XP.`,
          'emerald'
        );
      } else {
        pushToast('Challenge claim approved.', 'emerald');
      }
    } else {
      pushToast(
        `Claim rejected${targetUser ? ` for ${targetUser.fullName}` : ''}.`,
        'gold'
      );
    }
  };

  /* ---- RIVAL HANDLERS ---- */
  const handleSendRivalRequest = (
    requesterId: string,
    recipientId: string,
    wagerXp = 0
  ): string | null => {
    if (requesterId === recipientId) {
      return 'You cannot select yourself as a rival.';
    }
    const target = users.find((u) => u.id === recipientId);
    if (!target) return 'Selected user could not be found.';

    const safeWager = [0, 100, 250, 500].includes(Number(wagerXp))
      ? Number(wagerXp)
      : 0;
    const requester = usersRef.current.find((u) => u.id === requesterId);
    if (safeWager > 0 && (!requester || requester.xp < safeWager)) {
      return `You need at least ${safeWager} XP available to stake this rivalry wager.`;
    }

    const existingActive = rivalries.find(
      (r) =>
        r.status === 'active' &&
        ((r.requesterId === requesterId && r.recipientId === recipientId) ||
          (r.requesterId === recipientId && r.recipientId === requesterId))
    );
    if (existingActive) {
      return `You already have an active rivalry with @${target.username}.`;
    }

    const existingPending = rivalries.find(
      (r) =>
        r.status === 'pending' &&
        ((r.requesterId === requesterId && r.recipientId === recipientId) ||
          (r.requesterId === recipientId && r.recipientId === requesterId))
    );
    if (existingPending) {
      return existingPending.requesterId === requesterId
        ? `A rival request to @${target.username} is already pending.`
        : `@${target.username} already sent you a pending request — accept it in Incoming Requests.`;
    }

    const created: RivalRecord = {
      id: `rv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      requesterId,
      recipientId,
      status: 'pending',
      createdAt: Date.now(),
      startedAt: null,
      endedAt: null,
      requesterEarnedXp: 0,
      recipientEarnedXp: 0,
      wagerXp: safeWager,
      history: [],
    };
    setRivalries((prev) => [created, ...prev]);
    pushToast(
      safeWager > 0
        ? `Rival request sent to @${target.username} (${safeWager} XP wager).`
        : `Rival request sent to @${target.username}.`,
      'blue'
    );
    return null;
  };

  const handleRespondRivalRequest = (rivalryId: string, accept: boolean) => {
    const targetRivalry = rivalries.find((r) => r.id === rivalryId);
    if (!targetRivalry || targetRivalry.status !== 'pending') return;

    const now = Date.now();
    const dateLabel = formatRivalDate(now);

    if (!accept) {
      setRivalries((prev) =>
        prev.map((r) =>
          r.id === rivalryId ? { ...r, status: 'declined', endedAt: now } : r
        )
      );
      pushToast('Rival request declined.', 'blue');
      return;
    }

    const reqUser = users.find((u) => u.id === targetRivalry.requesterId);
    const recUser = users.find((u) => u.id === targetRivalry.recipientId);
    if (!reqUser || !recUser) return;

    setRivalries((prev) =>
      prev.map((r) => {
        if (r.id === rivalryId) {
          return {
            ...r,
            status: 'active',
            startedAt: now,
            endedAt: null,
            requesterEarnedXp: 0,
            recipientEarnedXp: 0,
            baselineStats: {
              requester: buildUserSnapshot(reqUser, territories, 0),
              recipient: buildUserSnapshot(recUser, territories, 0),
            },
            history: [
              {
                id: `rve-start-${now}`,
                timestamp: now,
                dateLabel,
                type: 'started',
                title: `Friendly rivalry started: @${reqUser.username} vs @${recUser.username}`,
                detail:
                  'XP earned tracker starts at 0 XP for both competitors today. Both rivals are ready to grow.',
              },
            ],
          };
        }

        // Conclude any prior active rivalry involving either participant cleanly
        if (
          r.status === 'active' &&
          (r.requesterId === reqUser.id ||
            r.recipientId === reqUser.id ||
            r.requesterId === recUser.id ||
            r.recipientId === recUser.id)
        ) {
          const oldReq = users.find((u) => u.id === r.requesterId);
          const oldRec = users.find((u) => u.id === r.recipientId);
          return {
            ...r,
            status: 'ended',
            endedAt: now,
            finalStats:
              oldReq && oldRec
                ? {
                    requester: buildUserSnapshot(
                      oldReq,
                      territories,
                      r.requesterEarnedXp
                    ),
                    recipient: buildUserSnapshot(
                      oldRec,
                      territories,
                      r.recipientEarnedXp
                    ),
                  }
                : r.finalStats,
            history: [
              {
                id: `rve-end-${now}-${r.id}`,
                timestamp: now,
                dateLabel,
                type: 'ended',
                title: 'Rivalry concluded for a new matchup',
                detail:
                  'A new friendly rivalry was accepted. Both rivals carried strong progress forward.',
              },
              ...r.history,
            ],
          };
        }

        return r;
      })
    );
    pushToast('Friendly rivalry started!', 'emerald');
  };

  const handleCancelRivalRequest = (rivalryId: string) => {
    setRivalries((prev) =>
      prev.map((r) =>
        r.id === rivalryId && r.status === 'pending'
          ? { ...r, status: 'cancelled', endedAt: Date.now() }
          : r
      )
    );
    pushToast('Rival request cancelled.', 'blue');
  };

  const handleEndRivalry = (rivalryId: string, endedByUserId: string) => {
    const now = Date.now();
    const dateLabel = formatRivalDate(now);
    const actor = usersRef.current.find((u) => u.id === endedByUserId);
    const targetRivalry = rivalries.find(
      (r) => r.id === rivalryId && r.status === 'active'
    );

    let wagerNote = '';
    if (targetRivalry && (targetRivalry.wagerXp || 0) > 0) {
      const reqEarned = targetRivalry.requesterEarnedXp || 0;
      const recEarned = targetRivalry.recipientEarnedXp || 0;
      const diff = Math.abs(reqEarned - recEarned);
      const reqUser = usersRef.current.find(
        (u) => u.id === targetRivalry.requesterId
      );
      const recUser = usersRef.current.find(
        (u) => u.id === targetRivalry.recipientId
      );
      if (diff >= 50 && reqUser && recUser) {
        const winner = reqEarned > recEarned ? reqUser : recUser;
        const loser = reqEarned > recEarned ? recUser : reqUser;
        const transfer = Math.min(
          targetRivalry.wagerXp || 0,
          Math.max(0, loser.xp)
        );
        if (transfer > 0) {
          handleUpdateUserAny(winner.id, { xp: winner.xp + transfer });
          handleUpdateUserAny(loser.id, { xp: Math.max(0, loser.xp - transfer) });
          wagerNote = ` Wager settled: @${winner.username} won ${transfer} XP from @${loser.username}.`;
          pushToast(
            `Rivalry Wager: @${winner.username} claimed ${transfer} XP!`,
            'gold'
          );
        } else {
          wagerNote = ' Wager settled at 0 XP (no loser balance).';
        }
      } else {
        wagerNote = ` Wager of ${targetRivalry.wagerXp} XP voided (lead under 50 XP minimum).`;
      }
    }

    setRivalries((prev) =>
      prev.map((r) => {
        if (r.id !== rivalryId || r.status !== 'active') return r;
        const reqUser = usersRef.current.find((u) => u.id === r.requesterId);
        const recUser = usersRef.current.find((u) => u.id === r.recipientId);
        return {
          ...r,
          status: 'ended',
          endedAt: now,
          finalStats:
            reqUser && recUser
              ? {
                  requester: buildUserSnapshot(
                    reqUser,
                    territories,
                    r.requesterEarnedXp
                  ),
                  recipient: buildUserSnapshot(
                    recUser,
                    territories,
                    r.recipientEarnedXp
                  ),
                }
              : r.finalStats,
          history: [
            {
              id: `rve-end-${now}`,
              timestamp: now,
              dateLabel,
              type: 'ended',
              actorUserId: endedByUserId,
              title: actor
                ? `@${actor.username} concluded this rivalry`
                : 'Rivalry concluded',
              detail: `Full comparison stats and timeline remain saved in Past Rivalries.${wagerNote}`,
            },
            ...r.history,
          ],
        };
      })
    );
    pushToast('Rivalry concluded and saved to history.', 'blue');
  };

  /* ---- 1V1 DUEL ARENA HANDLERS ---- */
  const pushDuelSyncNow = useCallback(
    (
      nextMatches?: DuelMatch[],
      nextQuestions?: DuelQuestion[],
      nextConfig?: DuelConfig
    ) => {
      const payload: {
        duelMatches?: DuelMatch[];
        duelQuestions?: DuelQuestion[];
        duelConfig?: DuelConfig;
      } = {};
      if (nextMatches) {
        payload.duelMatches = nextMatches;
        const ser = JSON.stringify(nextMatches);
        lastSyncedJsonRef.current[STORAGE_KEYS.duelMatches] = ser;
        try {
          localStorage.setItem(STORAGE_KEYS.duelMatches, ser);
        } catch {
          // Ignore quota issues
        }
        if (supabaseReadyRef.current) {
          void saveStoreToSupabase(STORAGE_KEYS.duelMatches, nextMatches);
        }
      }
      if (nextQuestions) {
        payload.duelQuestions = nextQuestions;
        const serQ = JSON.stringify(nextQuestions);
        lastSyncedJsonRef.current[STORAGE_KEYS.duelQuestions] = serQ;
        try {
          localStorage.setItem(STORAGE_KEYS.duelQuestions, serQ);
        } catch {
          // Ignore quota issues
        }
        if (supabaseReadyRef.current) {
          void saveStoreToSupabase(STORAGE_KEYS.duelQuestions, nextQuestions);
        }
      }
      if (nextConfig) {
        payload.duelConfig = nextConfig;
      }
      if (duelBroadcastRef.current) {
        void duelBroadcastRef.current.send({
          type: 'broadcast',
          event: 'duel_sync',
          payload,
        });
      }
    },
    []
  );

  const settleCompletedDuelMatch = useCallback(
    (match: DuelMatch): DuelMatch => {
      if (match.status !== 'active' || match.winnerId !== null) return match;
      const now = Date.now();
      const maxMatchMs =
        match.questionIds.length * match.secondsPerQuestion * 1000;

      const cProg: DuelParticipantProgress = match.challengerProgress.submitted
        ? match.challengerProgress
        : {
            ...match.challengerProgress,
            submitted: true,
            submittedAt: now,
            totalTimeMs: Math.max(match.challengerProgress.totalTimeMs, maxMatchMs),
          };
      const oProg: DuelParticipantProgress = match.opponentProgress.submitted
        ? match.opponentProgress
        : {
            ...match.opponentProgress,
            submitted: true,
            submittedAt: now,
            totalTimeMs: Math.max(match.opponentProgress.totalTimeMs, maxMatchMs),
          };

      let winnerId: string | 'draw' = 'draw';
      if (cProg.correctCount !== oProg.correctCount) {
        winnerId =
          cProg.correctCount > oProg.correctCount
            ? match.challengerId
            : match.opponentId;
      } else if (cProg.totalTimeMs !== oProg.totalTimeMs) {
        winnerId =
          cProg.totalTimeMs < oProg.totalTimeMs
            ? match.challengerId
            : match.opponentId;
      } else {
        winnerId = 'draw';
      }

      const wager = match.wagerXp ?? duelConfigRef.current.wagerXp ?? 1000;
      const xpTransferred = winnerId === 'draw' ? 0 : wager;

      if (winnerId !== 'draw' && xpTransferred > 0) {
        const loserId =
          winnerId === match.challengerId
            ? match.opponentId
            : match.challengerId;
        const nextUsers = usersRef.current.map((u) => {
          if (u.id === winnerId) return { ...u, xp: u.xp + xpTransferred };
          if (u.id === loserId)
            return { ...u, xp: Math.max(0, u.xp - xpTransferred) };
          return u;
        });
        usersRef.current = nextUsers;
        setUsers(nextUsers);
        void flushUsersNow(nextUsers);
      }

      return {
        ...match,
        challengerProgress: cProg,
        opponentProgress: oProg,
        status: 'completed',
        winnerId,
        xpTransferred,
        settledAt: now,
      };
    },
    [flushUsersNow]
  );

  // Expire pending 1-minute duel requests & auto-settle abandoned/timed-out duels
  useEffect(() => {
    const hasOpen = duelMatches.some(
      (m) => m.status === 'pending' || m.status === 'active'
    );
    if (!hasOpen) return;

    const timer = window.setInterval(() => {
      const now = Date.now();
      let changed = false;
      const next = duelMatchesRef.current.map((m) => {
        if (m.status === 'pending' && now >= m.expiresAt) {
          changed = true;
          return { ...m, status: 'expired' as const };
        }
        if (m.status === 'active' && m.startedAt) {
          const deadline =
            m.startedAt +
            m.questionIds.length * m.secondsPerQuestion * 1000 +
            3500;
          const bothDone =
            m.challengerProgress.submitted && m.opponentProgress.submitted;
          const myId = currentUserId;
          const iAlreadySubmitted =
            (m.challengerId === myId && m.challengerProgress.submitted) ||
            (m.opponentId === myId && m.opponentProgress.submitted);
          const neitherSubmittedOwner =
            !m.challengerProgress.submitted &&
            !m.opponentProgress.submitted &&
            m.challengerId === myId;
          if (bothDone || (now >= deadline && (iAlreadySubmitted || neitherSubmittedOwner))) {
            changed = true;
            return settleCompletedDuelMatch(m);
          }
        }
        return m;
      });

      if (changed) {
        duelMatchesRef.current = next;
        setDuelMatches(next);
        pushDuelSyncNow(next);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [duelMatches, currentUserId, pushDuelSyncNow, settleCompletedDuelMatch]);

  const handleSendDuelRequest = (
    opponentId: string,
    topic: string
  ): string | null => {
    if (!currentUser) return 'You must be logged in to send a 1v1 challenge.';
    if (opponentId === currentUser.id) {
      return 'You cannot challenge yourself.';
    }
    const opponent = usersRef.current.find((u) => u.id === opponentId);
    if (!opponent) return 'Selected opponent could not be found.';

    if (currentUser.xp < DUEL_REQUIRED_XP) {
      return `You need at least ${DUEL_REQUIRED_XP.toLocaleString()} XP to enter a 1v1 Duel.`;
    }
    if (opponent.xp < DUEL_REQUIRED_XP) {
      return `@${opponent.username} currently has ${opponent.xp.toLocaleString()} XP and needs at least ${DUEL_REQUIRED_XP.toLocaleString()} XP to duel.`;
    }

    const now = Date.now();
    const busyMatch = duelMatchesRef.current.find(
      (m) =>
        (m.status === 'active' || (m.status === 'pending' && now < m.expiresAt)) &&
        (m.challengerId === currentUser.id ||
          m.opponentId === currentUser.id ||
          m.challengerId === opponentId ||
          m.opponentId === opponentId)
    );
    if (busyMatch) {
      return 'One of you already has an active or pending 1v1 challenge.';
    }

    const previewPool = selectDuelQuestions(
      duelQuestionsRef.current,
      topic,
      currentUser.id,
      opponent.id
    );
    if (previewPool.length === 0) {
      return `No approved active questions found in "${topic}" yet.`;
    }

    const emptyProgress = (uid: string): DuelParticipantProgress => ({
      userId: uid,
      currentIndex: 0,
      answers: {},
      questionTimesMs: {},
      correctCount: 0,
      totalTimeMs: 0,
      submitted: false,
      submittedAt: null,
    });

    const newMatch: DuelMatch = {
      id: `duel-${now}-${Math.random().toString(36).slice(2, 7)}`,
      topic,
      challengerId: currentUser.id,
      opponentId: opponent.id,
      status: 'pending',
      createdAt: now,
      expiresAt: now + DUEL_ACCEPT_WINDOW_MS,
      startedAt: null,
      secondsPerQuestion: duelConfigRef.current.secondsPerQuestion,
      wagerXp: duelConfigRef.current.wagerXp,
      questionIds: [],
      challengerProgress: emptyProgress(currentUser.id),
      opponentProgress: emptyProgress(opponent.id),
      winnerId: null,
      xpTransferred: 0,
      settledAt: null,
    };

    const nextMatches = [newMatch, ...duelMatchesRef.current];
    duelMatchesRef.current = nextMatches;
    setDuelMatches(nextMatches);
    pushDuelSyncNow(nextMatches);
    pushToast(
      `1v1 challenge sent to @${opponent.username} (${topic}). 60s to accept.`,
      'gold'
    );
    return null;
  };

  const handleRespondDuelRequest = (matchId: string, accept: boolean) => {
    const match = duelMatchesRef.current.find((m) => m.id === matchId);
    if (!match || match.status !== 'pending') return;

    const now = Date.now();
    if (now >= match.expiresAt) {
      const nextExpired = duelMatchesRef.current.map((m) =>
        m.id === matchId ? { ...m, status: 'expired' as const } : m
      );
      duelMatchesRef.current = nextExpired;
      setDuelMatches(nextExpired);
      pushDuelSyncNow(nextExpired);
      pushToast('This 1v1 challenge expired after 1 minute.', 'gold');
      return;
    }

    if (!accept) {
      const nextDeclined = duelMatchesRef.current.map((m) =>
        m.id === matchId ? { ...m, status: 'declined' as const } : m
      );
      duelMatchesRef.current = nextDeclined;
      setDuelMatches(nextDeclined);
      pushDuelSyncNow(nextDeclined);
      pushToast('1v1 challenge declined.', 'blue');
      return;
    }

    const challenger = usersRef.current.find((u) => u.id === match.challengerId);
    const opponent = usersRef.current.find((u) => u.id === match.opponentId);
    if (
      !challenger ||
      !opponent ||
      challenger.xp < DUEL_REQUIRED_XP ||
      opponent.xp < DUEL_REQUIRED_XP
    ) {
      const nextCancelled = duelMatchesRef.current.map((m) =>
        m.id === matchId ? { ...m, status: 'cancelled' as const } : m
      );
      duelMatchesRef.current = nextCancelled;
      setDuelMatches(nextCancelled);
      pushDuelSyncNow(nextCancelled);
      pushToast('Both challengers must hold at least 1,000 XP to start.', 'gold');
      return;
    }

    const selected = selectDuelQuestions(
      duelQuestionsRef.current,
      match.topic,
      match.challengerId,
      match.opponentId
    );
    if (selected.length === 0) {
      pushToast(`No approved questions available for ${match.topic}.`, 'gold');
      return;
    }

    const selectedIds = selected.map((q) => q.id);
    const selectedSet = new Set(selectedIds);
    const nextQuestions = duelQuestionsRef.current.map((q) => {
      if (!selectedSet.has(q.id)) return q;
      const mergedSeen = Array.from(
        new Set([...q.recentlySeenBy, match.challengerId, match.opponentId])
      ).slice(-12);
      return {
        ...q,
        timesUsed: q.timesUsed + 1,
        lastUsedAt: now,
        recentlySeenBy: mergedSeen,
      };
    });

    const resetProgress = (uid: string): DuelParticipantProgress => ({
      userId: uid,
      currentIndex: 0,
      answers: {},
      questionTimesMs: {},
      correctCount: 0,
      totalTimeMs: 0,
      submitted: false,
      submittedAt: null,
    });

    const nextMatches = duelMatchesRef.current.map((m) =>
      m.id === matchId
        ? {
            ...m,
            status: 'active' as const,
            startedAt: now,
            secondsPerQuestion: duelConfigRef.current.secondsPerQuestion,
            wagerXp: duelConfigRef.current.wagerXp,
            questionIds: selectedIds,
            challengerProgress: resetProgress(match.challengerId),
            opponentProgress: resetProgress(match.opponentId),
          }
        : m
    );

    duelQuestionsRef.current = nextQuestions;
    duelMatchesRef.current = nextMatches;
    setDuelQuestions(nextQuestions);
    setDuelMatches(nextMatches);
    pushDuelSyncNow(nextMatches, nextQuestions);
    pushToast(`1v1 Duel started! Topic: ${match.topic}`, 'emerald');
  };

  const handleCancelDuelRequest = (matchId: string) => {
    const nextMatches = duelMatchesRef.current.map((m) =>
      m.id === matchId && m.status === 'pending'
        ? { ...m, status: 'cancelled' as const }
        : m
    );
    duelMatchesRef.current = nextMatches;
    setDuelMatches(nextMatches);
    pushDuelSyncNow(nextMatches);
    pushToast('1v1 request cancelled.', 'blue');
  };

  const handleUpdateDuelProgress = (
    matchId: string,
    userId: string,
    progress: DuelParticipantProgress
  ) => {
    let settledMatch: DuelMatch | null = null;
    const nextMatches = duelMatchesRef.current.map((m) => {
      if (m.id !== matchId || m.status !== 'active') return m;
      const updated: DuelMatch =
        m.challengerId === userId
          ? { ...m, challengerProgress: progress }
          : m.opponentId === userId
            ? { ...m, opponentProgress: progress }
            : m;
      if (
        updated.challengerProgress.submitted &&
        updated.opponentProgress.submitted
      ) {
        settledMatch = settleCompletedDuelMatch(updated);
        return settledMatch;
      }
      return updated;
    });

    duelMatchesRef.current = nextMatches;
    setDuelMatches(nextMatches);
    pushDuelSyncNow(nextMatches);

    if (settledMatch) {
      const sm = settledMatch as DuelMatch;
      if (sm.winnerId === 'draw') {
        pushToast('1v1 Duel ended in a Draw! 0 XP transferred.', 'gold');
      } else if (sm.winnerId === currentUser?.id) {
        pushToast(
          `Victory in 1v1 Duel! +${sm.xpTransferred.toLocaleString()} XP claimed.`,
          'emerald'
        );
      } else if (
        sm.challengerId === currentUser?.id ||
        sm.opponentId === currentUser?.id
      ) {
        pushToast(
          `1v1 Duel settled. ${sm.xpTransferred.toLocaleString()} XP transferred.`,
          'blue'
        );
      }
    }
  };

  const handleFlagDuelQuestion = (questionId: string, reason: string) => {
    const trimmed = reason.trim() || 'Reported incorrect by player';
    const nextQuestions = duelQuestionsRef.current.map((q) => {
      if (q.id !== questionId) return q;
      const nextBy =
        currentUser?.id && !(q.flaggedByUserIds || []).includes(currentUser.id)
          ? [...(q.flaggedByUserIds || []), currentUser.id]
          : q.flaggedByUserIds || [];
      return {
        ...q,
        flaggedCount: q.flaggedCount + 1,
        flaggedReasons: [...(q.flaggedReasons || []), trimmed].slice(-10),
        flaggedByUserIds: nextBy,
      };
    });
    duelQuestionsRef.current = nextQuestions;
    setDuelQuestions(nextQuestions);
    pushDuelSyncNow(undefined, nextQuestions);
    pushToast('Question flagged for Admin review.', 'blue');
  };

  const handleAskAnonQuestion = (
    questionText: string,
    category: AnonQuestionCategory
  ) => {
    const entry: AnonymousQuestion = {
      id: `aq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      question: questionText,
      category,
      createdAt: Date.now(),
      adminReply: null,
      repliedAt: null,
      upvotes: 0,
      pinned: false,
    };
    setAnonQuestions((prev) => [entry, ...prev]);
    pushToast('Anonymous question posted to the public board.', 'gold');
  };

  const handleReplyAnonQuestion = (id: string, reply: string) => {
    if (!isAdmin) return;
    setAnonQuestions((prev) =>
      prev.map((q) =>
        q.id === id
          ? { ...q, adminReply: reply, repliedAt: Date.now() }
          : q
      )
    );
    pushToast('Admin reply published.', 'gold');
  };

  const handleTogglePinAnonQuestion = (id: string) => {
    if (!isAdmin) return;
    setAnonQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, pinned: !q.pinned } : q))
    );
  };

  const handleDeleteAnonQuestion = (id: string) => {
    if (!isAdmin) return;
    setAnonQuestions((prev) => prev.filter((q) => q.id !== id));
    pushToast('Question removed from board.', 'gold');
  };

  const handleToggleUpvoteAnonQuestion = (id: string, delta: 1 | -1) => {
    setAnonQuestions((prev) =>
      prev.map((q) =>
        q.id === id ? { ...q, upvotes: Math.max(0, q.upvotes + delta) } : q
      )
    );
  };

  const handleSubmitUserQuote = (
    text: string,
    tag: UserQuoteTag = 'General'
  ) => {
    const entry: DailyUserQuote = {
      id: `uq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text,
      tag,
      createdAt: Date.now(),
      status: 'pending',
      featured: false,
      reactions: { needed: 0, inspiring: 0, wise: 0 },
      reactedBy: {},
    };
    setUserQuotes((prev) => [entry, ...prev]);
    pushToast('Anonymous quote sent for admin verification.', 'gold');
  };

  const handleReactUserQuote = (id: string, key: UserQuoteReactionKey) => {
    if (!currentUser) return;
    const uid = currentUser.id;
    setUserQuotes((prev) =>
      prev.map((q) => {
        if (q.id !== id) return q;
        const currentBy = q.reactedBy || {};
        const userList = currentBy[uid] || [];
        const hasReacted = userList.includes(key);
        const nextUserList = hasReacted
          ? userList.filter((k) => k !== key)
          : [...userList, key];
        const prevCounts = q.reactions || { needed: 0, inspiring: 0, wise: 0 };
        const nextCount = Math.max(
          0,
          (prevCounts[key] || 0) + (hasReacted ? -1 : 1)
        );
        return {
          ...q,
          reactions: {
            ...prevCounts,
            [key]: nextCount,
          },
          reactedBy: {
            ...currentBy,
            [uid]: nextUserList,
          },
        };
      })
    );
  };

  const handleVerifyUserQuote = (
    id: string,
    decision: 'approved' | 'rejected',
    featureToday?: boolean
  ) => {
    if (!isAdmin) return;
    setUserQuotes((prev) =>
      prev.map((q) => {
        if (q.id === id) {
          return {
            ...q,
            status: decision,
            reviewedAt: Date.now(),
            featured: decision === 'approved' ? Boolean(featureToday) : false,
          };
        }
        return decision === 'approved' && featureToday
          ? { ...q, featured: false }
          : q;
      })
    );
    pushToast(
      decision === 'approved'
        ? featureToday
          ? 'Quote verified & featured on the Intro page.'
          : 'Quote verified and published.'
        : 'Quote marked as declined.',
      decision === 'approved' ? 'emerald' : 'gold'
    );
  };

  const handleToggleFeatureUserQuote = (id: string) => {
    if (!isAdmin) return;
    setUserQuotes((prev) => {
      const target = prev.find((q) => q.id === id);
      if (!target || target.status !== 'approved') return prev;
      const nextFeatured = !target.featured;
      return prev.map((q) =>
        q.id === id
          ? { ...q, featured: nextFeatured }
          : nextFeatured
            ? { ...q, featured: false }
            : q
      );
    });
    pushToast('Intro daily quote selection updated.', 'gold');
  };

  const handleDeleteUserQuote = (id: string) => {
    if (!isAdmin) return;
    setUserQuotes((prev) => prev.filter((q) => q.id !== id));
    pushToast('User quote deleted.', 'gold');
  };

  const newspaperActorId = currentUser?.id || guestReaderId;

  const applyReactionToEdition = <T extends NewspaperEdition>(
    ed: T,
    key: NewspaperReactionKey
  ): T => {
    const reactedBy = ed.reactedBy || {};
    const prevMine = reactedBy[newspaperActorId] || [];
    const already = prevMine.includes(key);
    const nextMine = already
      ? prevMine.filter((k) => k !== key)
      : [...prevMine, key];
    const prevCounts = ed.reactions || { applaud: 0, hype: 0, insightful: 0 };
    return {
      ...ed,
      reactions: {
        ...prevCounts,
        [key]: Math.max(0, (prevCounts[key] || 0) + (already ? -1 : 1)),
      },
      reactedBy: {
        ...reactedBy,
        [newspaperActorId]: nextMine,
      },
    };
  };

  const applyPollVoteToEdition = <T extends NewspaperEdition>(
    ed: T,
    optionIndex: number
  ): T => {
    if (!ed.poll || optionIndex < 0 || optionIndex >= ed.poll.options.length) {
      return ed;
    }
    const prevVotedBy = ed.poll.votedBy || {};
    const prevIdx =
      newspaperActorId in prevVotedBy ? prevVotedBy[newspaperActorId] : null;
    if (prevIdx === optionIndex) return ed;
    const nextVotes = { ...(ed.poll.votes || {}) };
    if (prevIdx !== null && prevIdx !== undefined) {
      const prevKey = String(prevIdx);
      nextVotes[prevKey] = Math.max(0, (nextVotes[prevKey] || 0) - 1);
    }
    const nextKey = String(optionIndex);
    nextVotes[nextKey] = (nextVotes[nextKey] || 0) + 1;
    return {
      ...ed,
      poll: {
        ...ed.poll,
        votes: nextVotes,
        votedBy: {
          ...prevVotedBy,
          [newspaperActorId]: optionIndex,
        },
      },
    };
  };

  const handleReactNewspaper = (
    editionId: string | 'live',
    key: NewspaperReactionKey
  ) => {
    if (editionId === 'live') {
      setNewspaper((prev) => applyReactionToEdition(prev, key));
    } else {
      setNewspaperArchive((prev) =>
        prev.map((ed) =>
          ed.id === editionId ? applyReactionToEdition(ed, key) : ed
        )
      );
    }
  };

  const handleVoteNewspaperPoll = (
    editionId: string | 'live',
    optionIndex: number
  ) => {
    if (editionId === 'live') {
      setNewspaper((prev) => applyPollVoteToEdition(prev, optionIndex));
    } else {
      setNewspaperArchive((prev) =>
        prev.map((ed) =>
          ed.id === editionId ? applyPollVoteToEdition(ed, optionIndex) : ed
        )
      );
    }
    pushToast('Chronicle poll vote recorded.', 'emerald');
  };

  const unansweredAnonCount = anonQuestions.filter((q) => !q.adminReply).length;
  const pendingUserQuotesCount = userQuotes.filter(
    (q) => q.status === 'pending'
  ).length;
  const extraEnjoyAdminAlerts = unansweredAnonCount + pendingUserQuotesCount;
  const connectAlertCount = currentUser
    ? getTotalUnreadMessagesCount(connectState, currentUser.id) +
      getPendingAssignmentsCount(
        connectState.assignments,
        currentUser.id,
        Boolean(isAdmin)
      )
    : 0;

  const navItems: {
    id: MainTab;
    label: string;
    requiresAuth?: boolean;
    badgeCount?: number;
    pulseTone?: 'violet' | 'rose' | 'blue';
  }[] = [
    { id: 'home', label: 'Home' },
    { id: 'hall-of-fame', label: 'Hall of Fame' },
    {
      id: 'ascension',
      label: 'Ascension',
      requiresAuth: true,
      pulseTone: canLevelUp ? 'violet' : undefined,
    },
    {
      id: 'territories',
      label: 'Territories',
      requiresAuth: true,
      badgeCount: dethroneAlerts.length,
      pulseTone: dethroneAlerts.length > 0 ? 'rose' : undefined,
    },
    { id: 'newspaper', label: 'Newspaper' },
    {
      id: 'system',
      label: 'System',
      requiresAuth: true,
      badgeCount: systemAlertCount,
      pulseTone: systemAlertCount > 0 ? 'blue' : undefined,
    },
    {
      id: 'extra-enjoy',
      label: 'Community',
      requiresAuth: true,
      badgeCount: isAdmin ? extraEnjoyAdminAlerts : 0,
      pulseTone: isAdmin && extraEnjoyAdminAlerts > 0 ? 'blue' : undefined,
    },
    {
      id: 'live-quiz',
      label: 'Live Arena',
    },
    {
      id: 'connect',
      label: 'DQR CONNECT',
      requiresAuth: true,
      badgeCount: connectAlertCount,
      pulseTone: connectAlertCount > 0 ? 'blue' : undefined,
    },
    ...(isAdmin
      ? [
          {
            id: 'admin' as MainTab,
            label: 'Admin',
            badgeCount: pendingChallengeClaimsCount,
            pulseTone:
              pendingChallengeClaimsCount > 0 ? ('blue' as const) : undefined,
          },
        ]
      : []),
  ];

  const playlistTracks: SoundtrackTrack[] =
    introSettings.sitePlaylist && introSettings.sitePlaylist.length > 0
      ? introSettings.sitePlaylist
      : introSettings.siteAudioUrl
        ? [
            {
              id: 'primary',
              title: introSettings.siteAudioTitle || 'DQR Soundtrack',
              url: introSettings.siteAudioUrl,
            },
          ]
        : [];
  const safeTrackIdx =
    playlistTracks.length > 0 ? soundTrackIdx % playlistTracks.length : 0;
  const activeTrack = playlistTracks[safeTrackIdx] || null;
  const duckAudioNow =
    isTimedBattleActive && (introSettings.soundDuckDuringTimed ?? true);
  const effectiveAudioVolume = duckAudioNow
    ? Math.min(0.14, soundVolume * 0.25)
    : soundVolume;

  useEffect(() => {
    if (activeTab !== 'territories' && activeTab !== 'system') {
      setIsTimedBattleActive(false);
    }
  }, [activeTab]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.soundEnabled, JSON.stringify(soundEnabled));
      localStorage.setItem(STORAGE_KEYS.soundVolume, JSON.stringify(soundVolume));
      localStorage.setItem(STORAGE_KEYS.soundTrackIdx, JSON.stringify(safeTrackIdx));
    } catch {
      // Ignore quota errors
    }
    const audio = siteAudioRef.current;
    if (!audio) return;
    audio.volume = Math.max(0, Math.min(1, effectiveAudioVolume));
    if (soundEnabled && activeTrack?.url) {
      void audio.play().catch(() => {
        // Browser autoplay blocked until next user tap
      });
    } else {
      audio.pause();
    }
  }, [soundEnabled, soundVolume, safeTrackIdx, effectiveAudioVolume, activeTrack?.url]);

  const handleToggleSiteSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    const audio = siteAudioRef.current;
    if (next && activeTrack?.url && audio) {
      audio.volume = Math.max(0, Math.min(1, effectiveAudioVolume));
      void audio.play().catch(() => {
        pushToast('Tap play inside Soundtrack or page to start audio.', 'gold');
      });
      pushToast(`Playing: ${activeTrack.title}`, 'gold');
    } else if (next && !activeTrack?.url) {
      pushToast(
        'Sound enabled — upload songs in Admin → Introduction.',
        'gold'
      );
    } else if (!next && audio) {
      audio.pause();
      pushToast('Site sound muted.', 'gold');
    }
  };

  const handleSelectTrackIndex = (nextIdx: number) => {
    if (playlistTracks.length === 0) return;
    const wrapped =
      ((nextIdx % playlistTracks.length) + playlistTracks.length) %
      playlistTracks.length;
    setSoundTrackIdx(wrapped);
    if (!soundEnabled) {
      setSoundEnabled(true);
    }
  };

  const newspaperTickerItems = useMemo(() => {
    const items: string[] = [];
    if (newspaper.headline) {
      items.push(
        `${newspaper.volumeLabel || 'CHRONICLE'}: ${newspaper.headline}`
      );
    }
    const sortedQuizzes = [...quizzes].sort(
      (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
    );
    const latestQuiz = sortedQuizzes[0];
    if (latestQuiz) {
      const mvp = resolveQuizMvp(latestQuiz);
      items.push(
        `LATEST QUIZ: ${latestQuiz.quizName} (${latestQuiz.yearBS} BS) · Place: ${latestQuiz.position}${mvp ? ` · MVP: ${mvp}` : ''}`
      );
    }
    const topXpUser = [...users].sort((a, b) => b.xp - a.xp)[0];
    if (topXpUser) {
      items.push(
        `XP LEADER: @${topXpUser.username} (${topXpUser.xp.toLocaleString()} XP · Lv.${topXpUser.level})`
      );
    }
    const topStreakUser = [...users].sort((a, b) => b.streak - a.streak)[0];
    if (topStreakUser && topStreakUser.streak > 0) {
      items.push(
        `HOT STREAK: @${topStreakUser.username} (${topStreakUser.streak} days)`
      );
    }
    const terCounts: Record<string, number> = {};
    for (const t of territories) {
      if (t.currentHolderUserId) {
        terCounts[t.currentHolderUserId] =
          (terCounts[t.currentHolderUserId] || 0) + 1;
      }
    }
    const topTerEntry = Object.entries(terCounts).sort(
      (a, b) => b[1] - a[1]
    )[0];
    if (topTerEntry) {
      const sov = users.find((u) => u.id === topTerEntry[0]);
      if (sov) {
        items.push(
          `TERRITORY SOVEREIGN: @${sov.username} (${topTerEntry[1]} territory holds)`
        );
      }
    }
    const eloResult = computeAllDuelElos(duelMatches, users);
    const topDuelist = eloResult.leaderboard.find((p) => p.duelsPlayed > 0);
    if (topDuelist) {
      const duelistUser = users.find((u) => u.id === topDuelist.userId);
      if (duelistUser) {
        items.push(
          `1V1 ARENA #1: @${duelistUser.username} (${topDuelist.overallElo} Elo · ${topDuelist.wins}W-${topDuelist.losses}L)`
        );
      }
    }
    return items;
  }, [
    newspaper.headline,
    newspaper.volumeLabel,
    quizzes,
    users,
    territories,
    duelMatches,
  ]);

  return (
    <ClubThemeContext.Provider value={themeContextValue}>
    <MotionConfig reducedMotion="user">
    <div className={activeTheme.shellClass}>
      <audio
        ref={siteAudioRef}
        src={activeTrack?.url || undefined}
        loop={playlistTracks.length <= 1}
        onEnded={() => {
          if (playlistTracks.length > 1) {
            setSoundTrackIdx((prev) => (prev + 1) % playlistTracks.length);
          }
        }}
        preload="metadata"
      />
      {/* TOP NAVIGATION BAR */}
      <header className={activeTheme.headerClass}>
        <div className="mx-auto flex h-16 max-w-[1480px] items-center justify-between gap-2.5 px-3 sm:px-5">
          {/* Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className={`font-display text-xl font-bold tracking-[0.14em] transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:text-2xl ${activeTheme.brandClass}`}
          >
            DQR
          </button>

          {/* Navigation Links (Horizontally flexible so right controls & Logout never overflow) */}
          <nav
            aria-label="Primary Navigation"
            className="hidden flex-1 min-w-0 items-center justify-center gap-2.5 overflow-x-auto no-scrollbar lg:flex xl:gap-3.5"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              const locked = Boolean(item.requiresAuth && !isLoggedIn);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`relative inline-flex items-center gap-1 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer xl:text-[13px] ${
                    isActive
                      ? activeTheme.navActiveClass
                      : activeTheme.navInactiveClass
                  }`}
                >
                  {locked && <Lock className="h-3 w-3 opacity-70" />}
                  <span>{item.label}</span>
                  {item.pulseTone && !locked && (
                    <span
                      className="relative flex h-2 w-2 items-center justify-center"
                      title={
                        item.id === 'ascension'
                          ? 'Ready to Level Up!'
                          : item.id === 'territories'
                            ? `${dethroneAlerts.length} Territory Alert(s)`
                            : item.id === 'connect'
                              ? `${connectAlertCount} DQR Connect Notification(s)`
                              : `${systemAlertCount} System Notification(s)`
                      }
                    >
                      <span
                        className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                          item.pulseTone === 'rose'
                            ? 'bg-rose-400'
                            : item.pulseTone === 'violet'
                              ? 'bg-violet-400'
                              : 'bg-sky-400'
                        }`}
                      />
                      <span
                        className={`relative inline-flex h-2 w-2 rounded-full ${
                          item.pulseTone === 'rose'
                            ? 'bg-rose-400'
                            : item.pulseTone === 'violet'
                              ? 'bg-violet-300'
                              : 'bg-sky-400'
                        }`}
                      />
                    </span>
                  )}
                  {isActive && (
                    <motion.span
                      layoutId="dqr-nav-underline"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className={`absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full ${activeTheme.navUnderlineClass}`}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Auth, Theme & Soundtrack Mini-Player Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <ClubThemeSwitcher />
            </div>
            <div className="relative flex items-center">
              <div
                className={`inline-flex items-center overflow-hidden rounded-lg border transition-colors ${
                  soundEnabled
                    ? activeTheme.soundBtnOnClass
                    : activeTheme.soundBtnOffClass
                }`}
              >
                <button
                  type="button"
                  onClick={handleToggleSiteSound}
                  title={
                    activeTrack
                      ? `${soundEnabled ? 'Mute' : 'Play'} ${activeTrack.title}`
                      : 'Toggle Site Sound (upload song in Admin → Introduction)'
                  }
                  aria-label={soundEnabled ? 'Turn site sound off' : 'Turn site sound on'}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold hover:opacity-100 whitespace-nowrap cursor-pointer"
                >
                  {soundEnabled ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden 2xl:inline max-w-[90px] truncate">
                    {soundEnabled && activeTrack
                      ? activeTrack.title
                      : soundEnabled
                        ? 'Sound On'
                        : 'Sound Off'}
                  </span>
                  {duckAudioNow && soundEnabled && (
                    <span className="hidden sm:inline rounded bg-[#E63946]/25 px-1 py-0.5 font-mono text-[9px] text-[#FCA5A5]">
                      DUCKED
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSoundPopoverOpen((v) => !v)}
                  title="Open Soundtrack & Volume Mixer"
                  aria-label="Open Soundtrack Mixer"
                  className="border-l border-current/15 px-2 py-1.5 hover:bg-black/10 cursor-pointer"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                </button>
              </div>

              <AnimatePresence>
                {soundPopoverOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.96 }}
                    transition={{ duration: 0.2 }}
                    className={`absolute right-0 top-12 z-50 w-72 rounded-2xl p-4 text-left backdrop-blur-md ${activeTheme.popoverClass}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-wider uppercase ${activeTheme.accentTextClass}`}>
                        <Music className="h-3.5 w-3.5" />
                        <span>Soundtrack Mixer</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setSoundPopoverOpen(false)}
                        className="rounded p-1 opacity-60 hover:opacity-100 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className={`mt-2.5 rounded-xl border p-2.5 ${activeTheme.cardAltClass}`}>
                      <p className="truncate text-xs font-semibold">
                        {activeTrack ? activeTrack.title : 'No tracks uploaded yet'}
                      </p>
                      <p className={`mt-0.5 text-[10px] ${activeTheme.mutedTextClass}`}>
                        {duckAudioNow
                          ? 'Timed battle active — softened automatically'
                          : playlistTracks.length > 0
                            ? `Track ${safeTrackIdx + 1} of ${playlistTracks.length}`
                            : 'Admin can upload tracks in Admin → Introduction'}
                      </p>

                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={playlistTracks.length <= 1}
                            onClick={() => handleSelectTrackIndex(safeTrackIdx - 1)}
                            className="rounded-lg border border-current/15 bg-current/5 p-1.5 opacity-80 hover:opacity-100 disabled:opacity-35 cursor-pointer"
                          >
                            <ChevronLeft className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={handleToggleSiteSound}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${activeTheme.loginBtnClass}`}
                          >
                            {soundEnabled ? (
                              <>
                                <Pause className="h-3 w-3" />
                                <span>Mute</span>
                              </>
                            ) : (
                              <>
                                <Play className="h-3 w-3" />
                                <span>Play</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={playlistTracks.length <= 1}
                            onClick={() => handleSelectTrackIndex(safeTrackIdx + 1)}
                            className="rounded-lg border border-current/15 bg-current/5 p-1.5 opacity-80 hover:opacity-100 disabled:opacity-35 cursor-pointer"
                          >
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <span className={`font-mono text-[11px] font-bold ${activeTheme.accentTextClass}`}>
                          {Math.round(soundVolume * 100)}%
                        </span>
                      </div>

                      <div className="mt-2.5">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={Math.round(soundVolume * 100)}
                          onChange={(e) => setSoundVolume(Number(e.target.value) / 100)}
                          aria-label="Soundtrack volume"
                          className="h-1.5 w-full cursor-pointer accent-[#E63946]"
                        />
                      </div>
                    </div>

                    {playlistTracks.length > 0 && (
                      <div className="mt-2.5 max-h-36 space-y-1 overflow-y-auto pr-1">
                        {playlistTracks.map((trk, idx) => {
                          const isCurrent = idx === safeTrackIdx;
                          return (
                            <button
                              key={trk.id}
                              type="button"
                              onClick={() => handleSelectTrackIndex(idx)}
                              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] transition-colors cursor-pointer ${
                                isCurrent
                                  ? 'border border-[#E63946]/50 bg-[#E63946]/15 font-semibold'
                                  : 'opacity-80 hover:opacity-100'
                              }`}
                            >
                              <span className="truncate">
                                {idx + 1}. {trk.title}
                              </span>
                              {isCurrent && soundEnabled && (
                                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#E63946] animate-pulse" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <div className="hidden sm:block">
              <PWAInstallButton />
            </div>
            {currentUser ? (
              <>
                <span className={`hidden rounded-lg border px-2 py-1 text-xs font-medium xl:inline-block max-w-[130px] truncate whitespace-nowrap ${activeTheme.userChipClass}`}>
                  {currentUser.fullName}
                  {currentUser.role === 'admin' ? ' · Admin' : ''}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  title={`Logout (${currentUser.fullName})`}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${activeTheme.logoutBtnClass}`}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Logout</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setPendingTab(null);
                  setLoginOpen(true);
                }}
                className={`rounded-lg px-4 py-1.5 text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${activeTheme.loginBtnClass}`}
              >
                Login
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className={`rounded-lg border p-1.5 lg:hidden cursor-pointer ${activeTheme.soundBtnOffClass}`}
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className={`px-4 py-3 lg:hidden ${activeTheme.mobileDrawerClass}`}>
            <nav className="grid grid-cols-2 gap-1.5">
              {navItems.map((item) => {
                const locked = Boolean(item.requiresAuth && !isLoggedIn);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`flex items-center justify-between gap-1.5 rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors ${
                      activeTab === item.id
                        ? activeTheme.isLight
                          ? 'border border-[#9f1d2c]/45 bg-[#f2e5ce] text-[#1f1810]'
                          : 'border border-[#d4af37]/45 bg-white/10 text-white'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {locked && <Lock className="h-3 w-3 opacity-70" />}
                      <span>{item.label}</span>
                    </span>
                    {item.pulseTone && !locked && (
                      <span
                        className={`h-2 w-2 rounded-full ${
                          item.pulseTone === 'rose'
                            ? 'bg-rose-400'
                            : item.pulseTone === 'violet'
                              ? 'bg-violet-300'
                              : 'bg-sky-400'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="mt-3 border-t border-current/10 pt-3">
              <ClubThemeSwitcher compact />
            </div>
            <div className="mt-2.5 border-t border-current/10 pt-2.5 sm:hidden">
              <PWAInstallButton compact />
            </div>
          </div>
        )}
        {/* Smooth Top Navigation Progress Hairline on Tab Switch */}
        <motion.div
          key={`nav-hairline-${activeTab}`}
          aria-hidden="true"
          initial={{ scaleX: 0, opacity: 0.95 }}
          animate={{ scaleX: 1, opacity: [0.95, 1, 0] }}
          transition={{ duration: 0.52, ease: [0.16, 1, 0.3, 1] }}
          style={{ transformOrigin: 'left' }}
          className={`pointer-events-none absolute inset-x-0 bottom-0 h-[2px] ${activeTheme.headerHairlineClass}`}
        />
      </header>

      {/* ACTIVE PAGE */}
      <main className="pb-20 lg:pb-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
        {activeTab === 'home' && (
          <IntroductionPage
            settings={introSettings}
            isLoggedIn={isLoggedIn}
            onGetStarted={() => {
              if (isLoggedIn) navigateTo('hall-of-fame');
              else {
                setPendingTab('ascension');
                setLoginOpen(true);
              }
            }}
            onGoHallOfFame={() => navigateTo('hall-of-fame')}
            latestNewspaper={newspaper}
            onGoNewspaper={() => navigateTo('newspaper')}
          />
        )}

        {activeTab === 'hall-of-fame' && (
          <div className={activeTheme.arenaFrameClass}>
            <HallOfFame
              bsYears={bsYears}
              quizzes={quizzes}
              gallery={gallery}
              users={effectiveUsers}
              pastWinners={pastWinners}
              ranks={ranks}
            />
          </div>
        )}

        {activeTab === 'ascension' && currentUser && (
          <div className={activeTheme.arenaFrameClass}>
          <AscensionPath
            currentUser={currentUser}
            users={effectiveUsers}
            ranks={ranks}
            levelRanges={levelRanges}
            streakBands={streakBands}
            titles={titles}
            achievements={achievements}
            auctions={auctions}
            pastWinners={pastWinners}
            certificates={certificates}
            weeklyTracker={
              weeklyTrackers[currentUser.id] ||
              createInitialWeeklyTracker(currentUser, territories)
            }
            onDismissWeeklySummary={(uid, weekStartIso) => {
              setWeeklyTrackers((prev) => {
                const existing = prev[uid];
                if (!existing) return prev;
                return {
                  ...prev,
                  [uid]: {
                    activeWeek:
                      existing.activeWeek.weekStartIso === weekStartIso
                        ? { ...existing.activeWeek, dismissedEndOfWeek: true }
                        : existing.activeWeek,
                    completedWeeks: existing.completedWeeks.map((cw) =>
                      cw.weekStartIso === weekStartIso
                        ? { ...cw, dismissedEndOfWeek: true }
                        : cw
                    ),
                  },
                };
              });
            }}
            onLevelUp={handleLevelUp}
            onAcknowledgeAnnouncement={(uid) =>
              handleUpdateUserAny(uid, { announcementChecked: true })
            }
            onBuyTitle={handleBuyTitle}
            onEquipTitle={(uid, tid) =>
              handleUpdateUserAny(uid, { equippedTitleId: tid })
            }
            onBuyAvatarFrame={handleBuyAvatarFrame}
            onEquipAvatarFrame={handleEquipAvatarFrame}
            onBuyShowcaseBanner={handleBuyShowcaseBanner}
            onToggleEquipAchievement={handleToggleEquipAchievement}
            onUpdateProfile={(uid, patch) => handleUpdateUserAny(uid, patch)}
            onPlaceBid={handlePlaceBid}
            onSettleAuction={handleSettleAuction}
            dethroneAlerts={dethroneAlerts}
            onDismissDethroneAlert={handleDismissDethroneAlert}
            outbidAlerts={outbidAlerts}
            onDismissOutbidAlert={(auctionId) =>
              setOutbidAlerts((prev) =>
                prev.filter((a) => a.auctionId !== auctionId)
              )
            }
            onOpenTerritories={() => navigateTo('territories')}
            dailyGreeting={
              dailyGreeting?.userId === currentUser.id
                ? dailyGreeting.greeting
                : null
            }
            onDismissDailyGreeting={() => setDailyGreeting(null)}
            quizzes={quizzes}
            territories={territories}
            bsYears={bsYears}
            duelMatches={duelMatches}
            yearlyRecords={yearlyRecords}
          />
          </div>
        )}

        {activeTab === 'territories' && currentUser && (
          <TerritoriesPage
            currentUser={currentUser}
            users={effectiveUsers}
            territories={territories}
            dethroneAlerts={dethroneAlerts}
            onDismissDethroneAlert={handleDismissDethroneAlert}
            onTimedSessionChange={setIsTimedBattleActive}
            onSubmitAttempt={handleSubmitTerritoryAttempt}
          />
        )}

        {activeTab === 'newspaper' && (
          <NewspaperPage
            edition={newspaper}
            archive={newspaperArchive}
            tickerItems={newspaperTickerItems}
            currentUserId={newspaperActorId}
            onReactEdition={handleReactNewspaper}
            onVotePoll={handleVoteNewspaperPoll}
          />
        )}

        {activeTab === 'system' && currentUser && (
          <div className={activeTheme.arenaFrameClass}>
          <SystemPage
            currentUser={currentUser}
            users={effectiveUsers}
            ranks={ranks}
            config={systemConfig}
            messages={systemMessages}
            predictions={predictions}
            guidance={guidance}
            challenges={challenges}
            challengeClaims={challengeClaims}
            verdict={verdicts.find((v) => v.userId === currentUser.id)}
            quizzes={quizzes}
            territories={territories}
            rivalries={rivalries}
            weeklyTrackers={weeklyTrackers}
            onSendMessage={handleSendSystemMessage}
            onMarkMessagesRead={handleMarkMessagesRead}
            onClaimChallenge={handleClaimChallenge}
            onSendRivalRequest={handleSendRivalRequest}
            onRespondRivalRequest={handleRespondRivalRequest}
            onCancelRivalRequest={handleCancelRivalRequest}
            onEndRivalry={handleEndRivalry}
            duelConfig={duelConfig}
            duelQuestions={duelQuestions}
            duelMatches={duelMatches}
            onSendDuelRequest={handleSendDuelRequest}
            onRespondDuelRequest={handleRespondDuelRequest}
            onCancelDuelRequest={handleCancelDuelRequest}
            onUpdateDuelProgress={handleUpdateDuelProgress}
            onFlagDuelQuestion={handleFlagDuelQuestion}
            onTimedSessionChange={setIsTimedBattleActive}
            onToggleOpenForDuel={(open, note) => {
              handleUpdateUserAny(currentUser.id, {
                openForDuel: open,
                duelStatusNote: (
                  note ??
                  currentUser.duelStatusNote ??
                  ''
                ).slice(0, 36),
              });
              pushToast(
                open
                  ? 'You are now marked ⚡ Open for 1v1 Duels!'
                  : '1v1 duel status turned off.',
                open ? 'emerald' : 'gold'
              );
            }}
          />
          </div>
        )}

        {activeTab === 'extra-enjoy' && isLoggedIn && (
          <div className={activeTheme.arenaFrameClass}>
          <ExtraEnjoyPage
            questions={anonQuestions}
            userQuotes={userQuotes}
            isAdmin={isAdmin}
            currentUserId={currentUser?.id || ''}
            initialSubTab={extraSubTab}
            onAskQuestion={handleAskAnonQuestion}
            onReplyQuestion={handleReplyAnonQuestion}
            onTogglePinQuestion={handleTogglePinAnonQuestion}
            onDeleteQuestion={handleDeleteAnonQuestion}
            onToggleUpvoteQuestion={handleToggleUpvoteAnonQuestion}
            onSubmitUserQuote={handleSubmitUserQuote}
            onVerifyUserQuote={handleVerifyUserQuote}
            onToggleFeatureUserQuote={handleToggleFeatureUserQuote}
            onDeleteUserQuote={handleDeleteUserQuote}
            onReactUserQuote={handleReactUserQuote}
          />
          </div>
        )}

        {activeTab === 'live-quiz' && (
          <div className={activeTheme.arenaFrameClass}>
          <LiveQuizPage
            quizzes={liveQuizzes}
            config={liveQuizConfig}
            unlocked={liveQuizUnlocked}
            onUnlock={() => setLiveQuizUnlocked(true)}
            onLock={() => setLiveQuizUnlocked(false)}
            onLaunchQuiz={(quizId) => {
              setLiveQuizzes((prev) =>
                prev.map((q) =>
                  q.id === quizId
                    ? { ...q, usedCount: q.usedCount + 1, updatedAt: Date.now() }
                    : q
                )
              );
            }}
          />
          </div>
        )}

        {activeTab === 'connect' && currentUser && (
          <DqrConnectPage
            currentUser={currentUser}
            users={effectiveUsers}
            systemConfig={systemConfig}
            connectState={connectState}
            onUpdateConnectState={setConnectState}
            onUpdateUserAny={handleUpdateUserAny}
            onToast={pushToast}
          />
        )}

        {activeTab === 'admin' && isAdmin && currentUser && (
          <div className={activeTheme.arenaFrameClass}>
          <AdminPanel
            currentUser={currentUser}
            introSettings={introSettings}
            onUpdateIntro={setIntroSettings}
            bsYears={bsYears}
            onAddBsYear={(y) => setBsYears((p) => [...p, y].sort())}
            onDeleteBsYear={(y) =>
              setBsYears((p) => p.filter((x) => x !== y))
            }
            quizzes={quizzes}
            onSaveQuiz={handleSaveQuiz}
            onDeleteQuiz={(id) => {
              setQuizzes((p) => p.filter((q) => q.id !== id));
              void deleteQuizFromSupabaseTable(id);
              pushToast('Quiz record deleted.', 'gold');
            }}
            onRemovePlayerFromQuiz={handleRemovePlayerFromQuiz}
            gallery={gallery}
            onAddGalleryPhoto={(ph) => setGallery((p) => [ph, ...p])}
            onDeleteGalleryPhoto={(id) =>
              setGallery((p) => p.filter((g) => g.id !== id))
            }
            users={effectiveUsers}
            onCreateUser={handleCreateUser}
            onUpdateUserAny={handleUpdateUserAny}
            onDeleteUser={(uid) => {
              const nextUsers = usersRef.current.filter((u) => u.id !== uid);
              usersRef.current = nextUsers;
              setUsers(nextUsers);
              void flushUsersNow(nextUsers);
              void deleteUserFromSupabaseTable(uid);
              pushToast('User account deleted.', 'gold');
            }}
            ranks={ranks}
            onSaveRanks={setRanks}
            levelRanges={levelRanges}
            onSaveLevelRanges={setLevelRanges}
            streakBands={streakBands}
            onSaveStreakBands={setStreakBands}
            titles={titles}
            onAddTitle={(t) => setTitles((p) => [t, ...p])}
            achievements={achievements}
            onSaveAchievements={setAchievements}
            onKickUser={handleKickUserSession}
            writtenWorksheets={writtenWorksheets}
            onSaveWrittenWorksheets={setWrittenWorksheets}
            auctions={auctions}
            onCreateAuction={(a) => setAuctions((p) => [a, ...p])}
            onSettleAuction={handleSettleAuction}
            pastWinners={pastWinners}
            onAddPastWinner={(pw) => setPastWinners((p) => [pw, ...p])}
            onDeletePastWinner={(id) =>
              setPastWinners((p) => p.filter((x) => x.id !== id))
            }
            certificates={certificates}
            onSaveCertificates={setCertificates}
            territories={territories}
            onSaveTerritories={setTerritories}
            newspaper={newspaper}
            onSaveNewspaper={setNewspaper}
            newspaperArchive={newspaperArchive}
            onSaveNewspaperArchive={setNewspaperArchive}
            systemConfig={systemConfig}
            onSaveSystemConfig={setSystemConfig}
            yearlyRecords={yearlyRecords}
            systemMessages={systemMessages}
            onAdminReplyMessage={handleAdminReplyMessage}
            predictions={predictions}
            onSavePredictions={setPredictions}
            guidance={guidance}
            onSaveGuidance={setGuidance}
            challenges={challenges}
            onSaveChallenges={setChallenges}
            challengeClaims={challengeClaims}
            onReviewChallengeClaim={handleReviewChallengeClaim}
            verdicts={verdicts}
            onSaveVerdicts={setVerdicts}
            duelQuestions={duelQuestions}
            duelConfig={duelConfig}
            duelMatches={duelMatches}
            onSaveDuelQuestions={(next) => {
              duelQuestionsRef.current = next;
              setDuelQuestions(next);
              pushDuelSyncNow(undefined, next);
            }}
            onSaveDuelConfig={(next) => {
              duelConfigRef.current = next;
              setDuelConfig(next);
              pushDuelSyncNow(undefined, undefined, next);
            }}
            liveQuizzes={liveQuizzes}
            liveQuizConfig={liveQuizConfig}
            onSaveLiveQuizzes={setLiveQuizzes}
            onSaveLiveQuizConfig={setLiveQuizConfig}
            onDeleteLiveQuizRecord={(quizId) => {
              void deleteLiveQuizFromSupabaseTable(quizId);
            }}
          />
          </div>
        )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* MOBILE BOTTOM NAVIGATION BAR (PWA App Feel) */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className={`fixed inset-x-0 bottom-0 z-40 px-1.5 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden ${activeTheme.mobileBarClass}`}
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-center gap-1">
          {(
            [
              { id: 'home', label: 'Home', Icon: Home },
              {
                id: 'ascension',
                label: 'Ascension',
                Icon: Sparkles,
                locked: !isLoggedIn,
                dotClass: canLevelUp ? 'bg-violet-400' : undefined,
              },
              {
                id: 'territories',
                label: 'Territories',
                Icon: Castle,
                locked: !isLoggedIn,
                dotClass:
                  dethroneAlerts.length > 0 ? 'bg-rose-400' : undefined,
              },
              {
                id: 'system',
                label: 'System',
                Icon: Compass,
                locked: !isLoggedIn,
                dotClass: systemAlertCount > 0 ? 'bg-sky-400' : undefined,
              },
            ] as {
              id: MainTab;
              label: string;
              Icon: typeof Home;
              locked?: boolean;
              dotClass?: string;
            }[]
          ).map(({ id, label, Icon, locked, dotClass }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateTo(id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'border border-[#E63946]/45 bg-[#21131C] text-[#FCA5A5]'
                    : 'text-[#D4D4D8]/75 hover:text-white'
                }`}
              >
                <span className="relative">
                  <Icon className="h-4 w-4" />
                  {locked && (
                    <Lock className="absolute -top-1 -right-2 h-2.5 w-2.5 text-[#FCA5A5]/75" />
                  )}
                  {dotClass && !locked && (
                    <span
                      className={`absolute -top-0.5 -right-1.5 h-2 w-2 rounded-full ${dotClass}`}
                    />
                  )}
                </span>
                <span className="truncate">{label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen((v) => !v);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold transition-colors cursor-pointer ${
              mobileMenuOpen ||
              activeTab === 'hall-of-fame' ||
              activeTab === 'newspaper' ||
              activeTab === 'extra-enjoy' ||
              activeTab === 'connect' ||
              activeTab === 'admin'
                ? 'border border-[#E63946]/45 bg-[#21131C] text-[#FCA5A5]'
                : 'text-[#D4D4D8]/75 hover:text-white'
            }`}
          >
            <Menu className="h-4 w-4" />
            <span>More</span>
          </button>
        </div>
      </nav>

      <LoginModal
        open={loginOpen}
        users={users}
        onRefreshUsers={refreshUsersFromSupabase}
        onSyncMatchedUser={(matchedUser) => {
          const exists = usersRef.current.some((u) => u.id === matchedUser.id);
          const nextUsers = exists
            ? usersRef.current.map((u) =>
                u.id === matchedUser.id ? matchedUser : u
              )
            : [...usersRef.current, matchedUser];
          usersRef.current = nextUsers;
          setUsers(nextUsers);
        }}
        onClose={() => {
          setLoginOpen(false);
          setPendingTab(null);
        }}
        onSuccess={(user) => {
          const loginTs = Date.now();
          sessionLoginAtRef.current = loginTs;
          try {
            localStorage.setItem(
              STORAGE_KEYS.sessionLoginAt,
              JSON.stringify(loginTs)
            );
          } catch {
            // Ignore quota errors
          }
          setCurrentUserId(user.id);
          handleUpdateUserAny(user.id, {
            isOnline: true,
            lastLoggedIn: 'Online now',
            lastSeenAt: loginTs,
          });
          setLoginOpen(false);
          pushToast(`Welcome back, ${user.fullName}.`, 'gold');

          // First Login of the Day greeting (shown for 10s in Dashboard)
          const todayKey = getLocalDayKey();
          const checkins = loadStored<Record<string, string>>(
            STORAGE_KEYS.dailyCheckins,
            {}
          );
          if (checkins[user.id] !== todayKey) {
            try {
              localStorage.setItem(
                STORAGE_KEYS.dailyCheckins,
                JSON.stringify({ ...checkins, [user.id]: todayKey })
              );
            } catch {
              // Ignore storage quota issues
            }
            setDailyGreeting({
              userId: user.id,
              greeting: buildTimeOfDayGreeting(user),
            });
          }

          // December 31 Personalized Year-End Letter (shown upon login)
          if (isDecember31()) {
            setYearEndLetterData(
              buildYearEndLetterData(
                user,
                quizzes,
                territories,
                ranks,
                bsYears,
                yearlyRecords,
                systemConfig.yearEndConfig
              )
            );
            setYearEndLetterOpen(true);
          }

          if (pendingTab) {
            if (pendingTab === 'admin' && user.role !== 'admin') {
              setActiveTab('home');
            } else {
              setActiveTab(pendingTab);
            }
            setPendingTab(null);
          }
        }}
      />

      <YearEndLetterModal
        open={yearEndLetterOpen}
        data={yearEndLetterData}
        config={systemConfig.yearEndConfig}
        userId={currentUser?.id}
        onClose={() => {
          setYearEndLetterOpen(false);
          if (currentUser && isDecember31()) {
            const yearKey = `${new Date().getFullYear()}:${currentUser.id}`;
            const seenMap = loadStored<Record<string, boolean>>(
              STORAGE_KEYS.yearEndSeen,
              {}
            );
            try {
              localStorage.setItem(
                STORAGE_KEYS.yearEndSeen,
                JSON.stringify({ ...seenMap, [yearKey]: true })
              );
            } catch {
              // Ignore storage errors
            }
          }
        }}
      />

      <AnimatePresence>
        {goodbyeUsername && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: 'easeInOut' }}
            onClick={() => setGoodbyeUsername(null)}
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black px-6"
          >
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ delay: 0.48, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl text-center"
            >
              <div className="mb-5 flex items-center justify-center gap-3 text-2xl">
                <span>🌙</span>
                <span>✨</span>
                <span>🏰</span>
              </div>

              <p className="font-mono text-[11px] tracking-[0.3em] text-white/55 uppercase">
                Farewell · Dijan Quiz Rankings
              </p>

              <h2 className="mt-5 font-display text-3xl leading-snug font-semibold tracking-tight text-white sm:text-4xl">
                Rest well, {goodbyeUsername}.
              </h2>
              <p className="mt-2 font-display text-xl font-normal text-white/90 sm:text-2xl">
                The territories will still be here. ⚔️
              </p>

              <div className="mx-auto mt-7 h-px w-24 bg-white/25" />

              <motion.button
                type="button"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.05, duration: 0.45 }}
                onClick={() => setGoodbyeUsername(null)}
                className="mt-7 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/5 px-6 py-2 text-xs font-medium tracking-wider text-white/85 uppercase transition-colors hover:border-white/60 hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <span>Continue</span>
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <CelebrationFanfareModal
        event={fanfareEvent}
        userPhotoUrl={currentUser?.photoUrl}
        userFullName={currentUser?.fullName || 'Member'}
        onClose={() => setFanfareEvent(null)}
        onEquipUnlocked={
          fanfareEvent && currentUser && fanfareEvent.kind !== 'rank-up'
            ? () => {
                if (fanfareEvent.kind === 'title-unlock') {
                  handleUpdateUserAny(currentUser.id, {
                    equippedTitleId: fanfareEvent.title.id,
                  });
                  pushToast(`Equipped: ${fanfareEvent.title.name}`, 'gold');
                } else if (fanfareEvent.kind === 'frame-unlock') {
                  handleEquipAvatarFrame(currentUser.id, fanfareEvent.frame.id);
                }
              }
            : undefined
        }
      />

      <PWAUpdatePrompt />
      <OfflineIndicator />
      <ToastHost toasts={toasts} onDismiss={dismissToast} />
    </div>
    </MotionConfig>
    </ClubThemeContext.Provider>
  );
}
