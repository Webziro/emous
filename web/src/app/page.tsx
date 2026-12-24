'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import {
  Flame,
  MapPin,
  Globe,
  Plus,
  Dices,
  Flag,
  Hash,
  MessageCircle,
  Copy,
  Check,
  Share2,
  MessageSquareHeart,
  Sparkles,
  RefreshCw,
  Download,
  X,
  ExternalLink,
  Bell,
  TrendingUp,
  Volume2,
  VolumeX,
  Send,
  Clock,
  Eye,
  Gift,
  Wallet,
  Phone,
  Gamepad2,
  Trophy,
  ChevronDown,
} from 'lucide-react';
import {
  ALL_BACKGROUNDS,
  BRAND,
  calculateStreetCred,
  CardBackground,
  classifyPostTopics,
  CURATED_GRADIENTS,
  GAME_ADMIN_EMAIL,
  GAME_ADMIN_WHATSAPP,
  GAME_MAX_PLAYS_PER_DAY,
  GAME_SECONDS_PER_QUESTION,
  GAME_THEME_SONGS,
  GAME_TOPICS,
  GameLeaderboardEntryDTO,
  GameLobbyMatchDTO,
  GameMode,
  GameQuestionPublicDTO,
  GameThemeSongId,
  GameTopic,
  HostSessionDTO,
  InboxMessageDTO,
  NIGERIAN_BANKS,
  POPULAR_TAGS,
  PostDTO,
  REACTION_META,
  REACTION_TYPES,
  ReactionType,
  STORY_COLOR_PAIRS,
  TrendingPhraseItem,
  TrendingTagItem,
  UserIdentityDTO,
  WHATSAPP_GAME_SCRIPTS,
  addPostComment,
  createPost,
  fetchInbox,
  fetchPosts,
  fetchTrendingData,
  fetchWebGameStatus,
  flagInboxMessage,
  flagPost,
  getOrStartHostSession,
  getSavedHandleHistory,
  initZeroFrictionIdentity,
  pingAnalytics,
  pollWebGameMatch,
  quitWebGame,
  reactToPost,
  replyToInboxMessage,
  rerollHandle,
  shuffleCardBackground,
  startWebGame,
  submitRewardClaim,
  submitWebGame,
  switchToSavedHandle,
  voteOnPostPoll,
} from '@/lib/api-bundle';

function isLiveNewsPost(post?: PostDTO | null): boolean {
  if (!post) return false;
  const h = (post.authorHandle || '').toLowerCase();
  return (
    ['naijawire', 'punchfeed', 'nairabiz', 'africawire', 'techradar', 'sportpulse'].includes(h) ||
    Boolean(post.content?.startsWith('📰 '))
  );
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(
    1,
    Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  );
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

function formatBurnCountdown(createdAtIso: string): string {
  const createdMs = new Date(createdAtIso).getTime();
  const expiresMs = createdMs + BRAND.inboxBurnSeconds * 1000;
  const remainingMs = Math.max(0, expiresMs - Date.now());
  const days = Math.floor(remainingMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor(
    (remainingMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)
  );
  return `${days}d ${hours}h left`;
}

/**
 * Builds a clean, human-readable subject slug from a post's content & tag
 * so shared links immediately preview the subject matter in the URL!
 * Example: https://emous.vercel.app/feed/work-i-have-a-confession-hr-is-so-beautiful
 */
function buildPostSubjectSlug(post: PostDTO): string {
  const rawText = post.qaCard
    ? `${post.qaCard.question} ${post.qaCard.reply}`
    : post.content || '';
  const tagWord = (post.tag || '')
    .replace(/[^A-Za-z0-9]/g, '')
    .toLowerCase();
  const words = rawText
    .toLowerCase()
    .replace(/#[a-z0-9_]+/gi, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2)
    .slice(0, 7);

  const combined = [tagWord, ...words].filter(Boolean);
  const slug = combined.join('-').slice(0, 56).replace(/-+$/, '');
  return slug || 'anonymous-confession';
}

function buildPostShareUrl(post: PostDTO): string {
  const slug = buildPostSubjectSlug(post);
  return `https://${BRAND.domain}/feed/${slug}`;
}

function buildInboxShareUrl(handle: string): string {
  const cleanHandle = handle.replace(/^@/, '');
  return `https://${BRAND.domain}/${cleanHandle}`;
}

let sharedAudioCtx: AudioContext | null = null;

function getUnlockedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx =
      window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

let hasStickyVibration = false;

function triggerDeviceVibration(pattern: number | number[] = [240, 80, 260, 80, 300]): boolean {
  if (typeof navigator === 'undefined') return false;
  try {
    if (typeof navigator.vibrate === 'function') {
      const ok = navigator.vibrate(pattern);
      if (ok) return true;
      // Some Android OEM browsers only accept a single millisecond integer instead of pattern arrays
      const totalMs = Array.isArray(pattern) ? pattern[0] || 300 : pattern;
      return Boolean(navigator.vibrate(totalMs));
    }
  } catch {}
  return false;
}

/**
 * Rings a bright, unmistakable multi-pulse bell chime + triggers mobile haptic vibration
 * (including OS Notification vibrate for Android background polling) when sound is ON.
 */
function triggerBellRingAndVibrate(enabled = true, alertBody?: string) {
  if (!enabled || typeof window === 'undefined') return;
  if (localStorage.getItem('emous_bell_sound_v1') === 'false') return;

  // 1. Trigger Direct Vibration (Android Chrome / Samsung / Opera / Firefox)
  triggerDeviceVibration([220, 80, 240, 80, 300]);

  // 2. If user allowed Web Notifications, trigger native OS notification + hardware vibrate
  //    (bypasses background setInterval timer throttling on Android Chrome!)
  try {
    if (
      alertBody &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    ) {
      new Notification('emous 🔔', {
        body: alertBody,
        tag: 'emous-live-alert',
        vibrate: [220, 80, 260],
      } as NotificationOptions);
    }
  } catch {}

  // 3. Play Rich Metallic Bell Ring + Low-Frequency Thump via Web Audio API
  try {
    const ctx = getUnlockedAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const strikeBell = (freq: number, startTime: number, duration: number, vol = 0.28) => {
      // Fundamental tone
      const osc1 = ctx.createOscillator();
      // Metallic overtone
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, startTime);
      osc2.frequency.setValueAtTime(freq * 2.0, startTime);

      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(vol, startTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(startTime);
      osc2.start(startTime);
      osc1.stop(startTime + duration);
      osc2.stop(startTime + duration);
    };

    // Double bell ring ("Ding-Dong-Ding!") + subtle sub-bass thump
    strikeBell(110.0, now, 0.14, 0.22);
    strikeBell(880.0, now, 0.22, 0.3);
    strikeBell(1174.66, now + 0.14, 0.26, 0.32);
    strikeBell(1318.51, now + 0.3, 0.45, 0.35);
  } catch {}
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(' ');
  let line = '';
  let currentY = y;

  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' ';
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && n > 0) {
      ctx.fillText(line.trim(), x, currentY);
      line = words[n] + ' ';
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line.trim(), x, currentY);
  return currentY + lineHeight;
}

function triggerPngDownload(canvas: HTMLCanvasElement, filename: string) {
  canvas.toBlob(
    (blob) => {
      if (!blob) {
        const link = document.createElement('a');
        link.download = filename;
        link.href = canvas.toDataURL('image/png');
        link.click();
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.download = filename;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    },
    'image/png',
    1.0
  );
}

/**
 * Clean 1080x1080 message-only PNG image download (zero promo badges or auto-reply icons).
 * If user typed a real reply, includes only the clean message + real reply.
 */
function downloadCleanMessagePng(params: {
  handle: string;
  question: string;
  reply?: string;
  themeId: string;
}) {
  const theme =
    STORY_COLOR_PAIRS.find((t) => t.id === params.themeId) ||
    STORY_COLOR_PAIRS[0];
  const cleanReply = (params.reply || '').trim();
  const hasRealReply = cleanReply.length > 0;

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = hasRealReply ? 1280 : 1080;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = theme.canvasBg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const cardX = 80;
  const cardW = 920;

  if (!hasRealReply) {
    const cardY = 120;
    const cardH = 840;
    ctx.fillStyle = '#000000';
    ctx.fillRect(cardX + 18, cardY + 18, cardW, cardH);
    ctx.fillStyle = theme.topCardBg;
    ctx.fillRect(cardX, cardY, cardW, cardH);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 10;
    ctx.strokeRect(cardX, cardY, cardW, cardH);

    ctx.fillStyle = theme.topCardText;
    ctx.font = '800 54px sans-serif';
    ctx.textAlign = 'left';
    wrapCanvasText(
      ctx,
      `“${params.question}”`,
      cardX + 64,
      cardY + 190,
      cardW - 128,
      74
    );
  } else {
    const topY = 90;
    const topH = 520;
    ctx.fillStyle = '#000000';
    ctx.fillRect(cardX + 16, topY + 16, cardW, topH);
    ctx.fillStyle = theme.topCardBg;
    ctx.fillRect(cardX, topY, cardW, topH);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 10;
    ctx.strokeRect(cardX, topY, cardW, topH);

    ctx.fillStyle = theme.topCardText;
    ctx.font = '800 46px sans-serif';
    ctx.textAlign = 'left';
    wrapCanvasText(
      ctx,
      `“${params.question}”`,
      cardX + 55,
      topY + 135,
      cardW - 110,
      64
    );

    const botY = 660;
    const botH = 520;
    ctx.fillStyle = '#000000';
    ctx.fillRect(cardX + 16, botY + 16, cardW, botH);
    ctx.fillStyle = theme.bottomCardBg;
    ctx.fillRect(cardX, botY, cardW, botH);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 10;
    ctx.strokeRect(cardX, botY, cardW, botH);

    ctx.fillStyle = theme.bottomCardText;
    ctx.font = '800 46px sans-serif';
    wrapCanvasText(
      ctx,
      cleanReply,
      cardX + 55,
      botY + 135,
      cardW - 110,
      64
    );
  }

  triggerPngDownload(
    canvas,
    `emous-message-${params.handle.toLowerCase()}.png`
  );
}

/**
 * 9:16 Story PNG export — NEVER invents fake emoji replies.
 * Only renders a reply card if the user actually typed a real reply.
 */
function downloadStoryPng(params: {
  handle: string;
  question: string;
  reply?: string;
  themeId: string;
}) {
  const theme =
    STORY_COLOR_PAIRS.find((t) => t.id === params.themeId) ||
    STORY_COLOR_PAIRS[0];
  const cleanReply = (params.reply || '').trim();
  const hasRealReply = cleanReply.length > 0;

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = theme.canvasBg;
  ctx.fillRect(0, 0, 1080, 1920);

  const cardX = 90;
  const cardW = 900;

  if (hasRealReply) {
    const topCardY = 250;
    const topCardH = 620;

    ctx.fillStyle = '#000000';
    ctx.fillRect(cardX + 18, topCardY + 18, cardW, topCardH);
    ctx.fillStyle = theme.topCardBg;
    ctx.fillRect(cardX, topCardY, cardW, topCardH);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 10;
    ctx.strokeRect(cardX, topCardY, cardW, topCardH);

    ctx.fillStyle = theme.topCardText;
    ctx.font = '800 48px sans-serif';
    ctx.textAlign = 'left';
    wrapCanvasText(
      ctx,
      `“${params.question}”`,
      cardX + 55,
      topCardY + 160,
      cardW - 110,
      66
    );

    const bottomCardY = 940;
    const bottomCardH = 620;

    ctx.fillStyle = '#000000';
    ctx.fillRect(cardX + 18, bottomCardY + 18, cardW, bottomCardH);
    ctx.fillStyle = theme.bottomCardBg;
    ctx.fillRect(cardX, bottomCardY, cardW, bottomCardH);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 10;
    ctx.strokeRect(cardX, bottomCardY, cardW, bottomCardH);

    ctx.fillStyle = '#000000';
    ctx.fillRect(cardX + 45, bottomCardY + 45, 340, 56);
    ctx.fillStyle = '#FFE600';
    ctx.font = '800 24px sans-serif';
    ctx.fillText(
      `@${params.handle.toUpperCase()} REPLIED`,
      cardX + 68,
      bottomCardY + 82
    );

    ctx.fillStyle = theme.bottomCardText;
    ctx.font = '800 50px sans-serif';
    wrapCanvasText(
      ctx,
      cleanReply,
      cardX + 55,
      bottomCardY + 185,
      cardW - 110,
      68
    );
  } else {
    // Message only — clean centered card with zero auto-reply or social icons
    const topCardY = 440;
    const topCardH = 820;

    ctx.fillStyle = '#000000';
    ctx.fillRect(cardX + 18, topCardY + 18, cardW, topCardH);
    ctx.fillStyle = theme.topCardBg;
    ctx.fillRect(cardX, topCardY, cardW, topCardH);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 10;
    ctx.strokeRect(cardX, topCardY, cardW, topCardH);

    ctx.fillStyle = theme.topCardText;
    ctx.font = '800 54px sans-serif';
    ctx.textAlign = 'left';
    wrapCanvasText(
      ctx,
      `“${params.question}”`,
      cardX + 60,
      topCardY + 210,
      cardW - 120,
      74
    );
  }

  ctx.fillStyle = '#FF1E8E';
  ctx.fillRect(220, 1690, 640, 110);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 8;
  ctx.strokeRect(220, 1690, 640, 110);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${BRAND.domain}/${params.handle}`, 540, 1758);

  triggerPngDownload(canvas, `emous-story-${params.handle.toLowerCase()}.png`);
}

function downloadFeedCardStoryPng(post: PostDTO) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#0D0D11';
  ctx.fillRect(0, 0, 1080, 1920);

  ctx.fillStyle = '#CCFF00';
  ctx.fillRect(260, 130, 560, 82);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 8;
  ctx.strokeRect(260, 130, 560, 82);
  ctx.fillStyle = '#0D0D11';
  ctx.font = '900 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMOUS COMMUNITY FEED', 540, 184);

  const cardX = 85;
  const cardY = 290;
  const cardW = 910;
  const cardH = 1180;

  ctx.fillStyle = '#000000';
  ctx.fillRect(cardX + 20, cardY + 20, cardW, cardH);

  const colors = post.background?.colors || ['#FF1E8E', '#7928CA'];
  const grad = ctx.createLinearGradient(
    cardX,
    cardY,
    cardX + cardW,
    cardY + cardH
  );
  grad.addColorStop(0, colors[0] || '#FF1E8E');
  grad.addColorStop(1, colors[1] || '#7928CA');
  ctx.fillStyle = grad;
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.lineWidth = 10;
  ctx.strokeRect(cardX, cardY, cardW, cardH);

  ctx.fillStyle = '#000000';
  ctx.fillRect(cardX + 55, cardY + 55, 420, 68);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 28px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`@${post.authorHandle}`, cardX + 80, cardY + 99);

  ctx.fillStyle = post.background?.textColor || '#FFFFFF';
  ctx.font = '900 52px sans-serif';
  wrapCanvasText(
    ctx,
    `“${post.content}”`,
    cardX + 60,
    cardY + 240,
    cardW - 120,
    72
  );

  ctx.fillStyle = post.background?.badgeBg || '#CCFF00';
  ctx.fillRect(cardX + 55, cardY + cardH - 135, 390, 74);
  ctx.strokeRect(cardX + 55, cardY + cardH - 135, 390, 74);
  ctx.fillStyle = post.background?.badgeText || '#0D0D11';
  ctx.font = '900 28px sans-serif';
  ctx.fillText(post.tag, cardX + 80, cardY + cardH - 88);

  const rx = post.reactions || { fire: 0, skull: 0, eyes: 0, heart: 0 };
  ctx.fillStyle = '#000000';
  ctx.fillRect(cardX + 475, cardY + cardH - 135, 380, 74);
  ctx.fillStyle = '#FFE600';
  ctx.font = '800 26px sans-serif';
  ctx.fillText(
    `🔥 ${rx.fire}  💀 ${rx.skull}  👀 ${rx.eyes}  ❤️ ${rx.heart}`,
    cardX + 500,
    cardY + cardH - 88
  );

  ctx.fillStyle = '#FF1E8E';
  ctx.fillRect(200, 1620, 680, 112);
  ctx.strokeRect(200, 1620, 680, 112);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${BRAND.domain}/${post.authorHandle}`, 540, 1688);

  triggerPngDownload(canvas, `emous-card-${post.authorHandle.toLowerCase()}.png`);
}

export interface ActivityNotification {
  id: string;
  type: 'inbox' | 'reaction' | 'comment' | 'system';
  title: string;
  subtitle: string;
  targetScreen: 'feed' | 'inbox' | 'trending';
  createdAt: string;
  isRead: boolean;
}

export default function EmousHomeApp() {
  // Active Top-Level Screen ('feed' | 'trending' | 'game' | 'inbox')
  const [activeScreen, setActiveScreen] = useState<
    'feed' | 'trending' | 'game' | 'inbox'
  >('feed');

  // ₦1,000 Trivia Game State (for Web testing & live play)
  const [gameTopic, setGameTopic] = useState<GameTopic>('Mixed Hardcore');
  const [playsRemaining, setPlaysRemaining] = useState<number>(GAME_MAX_PLAYS_PER_DAY);
  const [leaderboard, setLeaderboard] = useState<GameLeaderboardEntryDTO[]>([]);
  const [openLobby, setOpenLobby] = useState<GameLobbyMatchDTO[]>([]);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [loadingGame, setLoadingGame] = useState(false);
  const [confirmQuitGame, setConfirmQuitGame] = useState(false);
  const [testerKey, setTesterKey] = useState<string>('');
  const [testerInput, setTesterInput] = useState<string>('');
  const [isTesterUnlocked, setIsTesterUnlocked] = useState(false);
  const [showHiddenTesterInput, setShowHiddenTesterInput] = useState(false);
  const [testerTapCount, setTesterTapCount] = useState(0);
  const [gameMusicEnabled, setGameMusicEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = localStorage.getItem('emous_game_music_v1');
    return saved === null ? true : saved === 'true';
  });
  const [gameThemeSong, setGameThemeSong] = useState<GameThemeSongId>(() => {
    if (typeof window === 'undefined') return 'afro_bounce';
    const saved = localStorage.getItem('emous_game_theme_v1') as GameThemeSongId | null;
    return saved || 'afro_bounce';
  });
  const [pendingInviteMatch, setPendingInviteMatch] = useState<{
    matchId: string;
    inviteCode: string;
    mode: GameMode;
    topic: string;
    questions: GameQuestionPublicDTO[];
  } | null>(null);
  const [openGameDropdown, setOpenGameDropdown] = useState<
    'topic' | 'song' | null
  >(null);

  const previewThemeSongRiff = useCallback((songId: GameThemeSongId) => {
    try {
      const ctx = getUnlockedAudioContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const notesMap: Record<GameThemeSongId, number[]> = {
        afro_bounce: [440, 523.25, 659.25],
        trap_808: [311.13, 392, 523.25],
        amapiano_log: [329.63, 440, 659.25],
        cyber_arcade: [587.33, 739.99, 880],
      };
      const notes = notesMap[songId] || notesMap.afro_bounce;
      const now = ctx.currentTime;
      notes.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = songId === 'trap_808' ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(f, now + idx * 0.08);
        gain.gain.setValueAtTime(0.08, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.15);
      });
    } catch {}
  }, []);
  const [activeMatch, setActiveMatch] = useState<{
    matchId: string;
    inviteCode: string;
    mode: GameMode;
    topic: string;
    questions: GameQuestionPublicDTO[];
  } | null>(null);
  const [qIndex, setQIndex] = useState(0);
  const [qTimer, setQTimer] = useState(GAME_SECONDS_PER_QUESTION);
  const [gameAnswers, setGameAnswers] = useState<number[]>([]);
  const quizStartMsRef = useRef<number>(0);
  const questionStartMsRef = useRef<number>(Date.now());
  const [gameResult, setGameResult] = useState<{
    matchId: string;
    inviteCode: string;
    mode: GameMode;
    score: number;
    totalQuestions: number;
    totalTimeMs: number;
    wonPrize: boolean;
    winningCode?: string;
    waitingForOpponent: boolean;
    outcomeMessage: string;
  } | null>(null);

  // Zero-Friction User Identity
  const [identity, setIdentity] = useState<UserIdentityDTO | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Screen 1: Feed State + Dynamic Categorization
  const [feedMode, setFeedMode] = useState<'global' | 'near'>('global');
  const [selectedTag, setSelectedTag] = useState<string>('All');
  const [selectedPhrase, setSelectedPhrase] = useState<string>('');
  const [dynamicTags, setDynamicTags] = useState<string[]>([...POPULAR_TAGS]);
  const [posts, setPosts] = useState<PostDTO[]>([]);
  const [isLoadingFeed, setIsLoadingFeed] = useState(true);
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: 40.7128,
    lng: -74.006,
  });
  const [gpsStatus, setGpsStatus] = useState<string>('5-mile radius active');
  const [toast, setToast] = useState<string | null>(null);

  // Trending Radar Tab State
  const [trendingPeriod, setTrendingPeriod] = useState<'24h' | '7d' | 'all'>(
    'all'
  );
  const [trendingTags, setTrendingTags] = useState<TrendingTagItem[]>([]);
  const [trendingPhrases, setTrendingPhrases] = useState<TrendingPhraseItem[]>(
    []
  );

  // Active Notification Bell & Auto-Refresh State
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = localStorage.getItem('emous_bell_sound_v1');
    return saved === null ? true : saved === 'true';
  });
  const toggleBellSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        localStorage.setItem('emous_bell_sound_v1', String(next));
      }
      if (next) {
        triggerDeviceVibration([180, 60, 220]);
        triggerBellRingAndVibrate(true);
        if (
          typeof Notification !== 'undefined' &&
          Notification.permission === 'default'
        ) {
          Notification.requestPermission().catch(() => {});
        }
      }
      return next;
    });
  }, []);
  const [isBellRinging, setIsBellRinging] = useState(false);
  const [notifications, setNotifications] = useState<ActivityNotification[]>(
    []
  );
  const [lastUpdatedLabel, setLastUpdatedLabel] = useState<string>('Live');
  const prevInboxCountRef = useRef<number | null>(null);
  const prevFeedTopIdRef = useRef<string | null>(null);

  // Share Options Modal State for Feed Posts (Copy Link, WhatsApp, X/Twitter, Native Share, or Download 9:16 PNG)
  const [activeSharePost, setActiveSharePost] = useState<PostDTO | null>(null);
  const [dbMode, setDbMode] = useState<'mongodb' | 'local-engine'>('mongodb');
  // Anonymous Whisper Comments Drawer State
  const [activeCommentPost, setActiveCommentPost] = useState<PostDTO | null>(
    null
  );
  const [commentText, setCommentText] = useState('');

  // Auto-detect accurate user GPS or IP-based coordinates on mount
  useEffect(() => {
    const fetchIpFallbackLocation = async () => {
      try {
        const res = await fetch('https://ipapi.co/json/');
        if (res.ok) {
          const data = await res.json();
          if (data.latitude && data.longitude) {
            setCoords({
              lat: Number(data.latitude),
              lng: Number(data.longitude),
            });
            const locName = [data.city, data.country_code]
              .filter(Boolean)
              .join(', ');
            setGpsStatus(
              locName
                ? `📍 ${locName} (${Number(data.latitude).toFixed(3)}, ${Number(
                    data.longitude
                  ).toFixed(3)}) • 5-mi radius`
                : `📍 (${Number(data.latitude).toFixed(3)}, ${Number(
                    data.longitude
                  ).toFixed(3)}) • 5-mi radius`
            );
          }
        }
      } catch {
        setGpsStatus('📍 5-mile local radius active');
      }
    };

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setCoords({ lat, lng });
          setGpsStatus(
            `📍 Exact GPS (${lat.toFixed(4)}, ${lng.toFixed(4)}) • 5-mi radius`
          );
        },
        () => {
          fetchIpFallbackLocation();
        },
        { enableHighAccuracy: true, timeout: 6000 }
      );
    } else {
      fetchIpFallbackLocation();
    }
  }, []);

  // Post Composer + 🎲 Card Shuffler + Live Dynamic Tag Preview + Wow Feature #5 (2-Option Polls)
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [draftContent, setDraftContent] = useState('');
  const [draftTagMode, setDraftTagMode] = useState<string>('AUTO');
  const [draftBg, setDraftBg] = useState<CardBackground>(CURATED_GRADIENTS[0]);
  const [enablePollDraft, setEnablePollDraft] = useState(false);
  const [pollOptionA, setPollOptionA] = useState('');
  const [pollOptionB, setPollOptionB] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);
  const [isShuffling, setIsShuffling] = useState(false);

  // Screen 2 & 4: Inbox + 9:16 Story Reply Generator + Hint Peek
  const [inboxMessages, setInboxMessages] = useState<InboxMessageDTO[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [demoGoldenWizardMode, setDemoGoldenWizardMode] = useState(false);
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>(
    {}
  );
  const [activeStoryMsg, setActiveStoryMsg] = useState<InboxMessageDTO | null>(
    null
  );
  const [replyText, setReplyText] = useState('');
  const [storyThemeId, setStoryThemeId] = useState<string>('story-pink-lime');
  const [isSavingReply, setIsSavingReply] = useState(false);
  const [handleHistory, setHandleHistory] = useState<string[]>([]);
  const [isHandleSwitcherOpen, setIsHandleSwitcherOpen] = useState(false);

  // WhatsApp Group Admin Loyalty (₦2,000 for 30+ unique devices per 24h game session)
  const [hostSession, setHostSession] = useState<HostSessionDTO | null>(null);
  const [isLoadingSession, setIsLoadingSession] = useState(false);
  const [groupNameInput, setGroupNameInput] = useState('My WhatsApp Squad');
  const [selectedScriptIdx, setSelectedScriptIdx] = useState(0);
  const [isClaimModalOpen, setIsClaimModalOpen] = useState(false);
  const [claimBankName, setClaimBankName] = useState<string>(NIGERIAN_BANKS[0]);
  const [claimAccountNumber, setClaimAccountNumber] = useState('');
  const [claimAccountName, setClaimAccountName] = useState('');
  const [claimWhatsappNumber, setClaimWhatsappNumber] = useState('');
  const [isSubmittingClaim, setIsSubmittingClaim] = useState(false);

  const STORAGE_POSTS_CACHE = 'emous_permanent_feed_posts_v3';
  const STORAGE_INBOX_CACHE = 'emous_inbox_cache_v2';
  const STORAGE_REACTIONS_CACHE = 'emous_reactions_cache_v2';

  const fireBellAlert = useCallback(
    (toastMsg: string) => {
      triggerBellRingAndVibrate(soundEnabled, toastMsg);
      setIsBellRinging(true);
      setTimeout(() => setIsBellRinging(false), 2000);
      setToast(toastMsg);
      setTimeout(() => setToast(null), 3500);
    },
    [soundEnabled]
  );

  // Unlock Web Audio Context + Sticky Vibration activation on user's first tap anywhere
  useEffect(() => {
    const unlock = () => {
      getUnlockedAudioContext();
      if (!hasStickyVibration && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(1);
          hasStickyVibration = true;
        } catch {}
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3400);
  }, []);

  const getLocalRxCache = (): Record<
    string,
    { reactions: any; myReactions: ReactionType[] }
  > => {
    if (typeof window === 'undefined') return {};
    try {
      return JSON.parse(localStorage.getItem(STORAGE_REACTIONS_CACHE) || '{}');
    } catch {
      return {};
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      if (tab === 'inbox') setActiveScreen('inbox');
      if (tab === 'trending') setActiveScreen('trending');
    }
  }, []);

  useEffect(() => {
    initZeroFrictionIdentity().then((user) => {
      setIdentity(user);
      setHandleHistory(
        user.handleHistory?.length
          ? user.handleHistory
          : getSavedHandleHistory(user.handle)
      );
      const sessionCode =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('g')?.trim().toUpperCase() || undefined
          : undefined;
      pingAnalytics({
        eventType: 'page_view',
        route: typeof window !== 'undefined' ? window.location.pathname : '/',
        handle: user.handle,
        sessionCode,
      });
    });
  }, []);

  const currentHandle = demoGoldenWizardMode
    ? 'GoldenWizard'
    : identity?.handle || 'GoldenWizard';

  const loadHostSession = useCallback(
    async (forceNew = false) => {
      if (!identity?.handle || demoGoldenWizardMode) return;
      setIsLoadingSession(true);
      try {
        const s = await getOrStartHostSession({
          handle: identity.handle,
          groupName: groupNameInput.trim() || undefined,
          forceNew,
        });
        setHostSession(s);
        if (s.didAutoReset) {
          showToast(
            '⏱️ 3-hour window ended before 30/30 — counter reset back to 0!'
          );
        }
      } catch {
      } finally {
        setIsLoadingSession(false);
      }
    },
    [identity?.handle, demoGoldenWizardMode, groupNameInput, showToast]
  );

  // Live 1-second 3-hour interval countdown timer (starts when the 1st qualified message drops)
  const [sessionCountdown, setSessionCountdown] = useState<string>('3h 00m 00s');
  useEffect(() => {
    if (!hostSession || hostSession.status !== 'active') return;
    if (!hostSession.windowStartedAt || hostSession.uniqueDeviceCount === 0) {
      setSessionCountdown('Starts on 1st message (3h 00m 00s)');
      return;
    }
    const tick = () => {
      const ms = new Date(hostSession.expiresAt).getTime() - Date.now();
      if (ms <= 0) {
        setSessionCountdown('0h 00m 00s (Resetting...)');
        loadHostSession(false);
        return;
      }
      const totalSec = Math.floor(ms / 1000);
      const h = Math.floor(totalSec / 3600);
      const m = Math.floor((totalSec % 3600) / 60);
      const s = totalSec % 60;
      setSessionCountdown(
        `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`
      );
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [hostSession, loadHostSession]);

  useEffect(() => {
    if (activeScreen === 'inbox' && identity?.handle && !demoGoldenWizardMode) {
      loadHostSession(false);
    }
  }, [activeScreen, identity?.handle, demoGoldenWizardMode, loadHostSession]);

  // ₦1,000 Trivia Game Loaders & 10s Timer
  const loadWebGameStatus = useCallback(async (overrideKey?: string) => {
    try {
      const key =
        overrideKey ??
        (testerKey ||
          (typeof window !== 'undefined'
            ? sessionStorage.getItem('emous_tester_key') || ''
            : ''));
      if (key && !testerKey) setTesterKey(key);
      const data = await fetchWebGameStatus(key || undefined);
      setPlaysRemaining(data.playsRemaining);
      setIsTesterUnlocked(Boolean(data.isTester));
      setLeaderboard(data.leaderboard || []);
      setOpenLobby(data.lobby || []);
      return Boolean(data.isTester);
    } catch {
      return false;
    }
  }, [testerKey]);

  useEffect(() => {
    if (activeScreen === 'game') {
      loadWebGameStatus();
    }
  }, [activeScreen, loadWebGameStatus]);

  // Persist active quiz state across tab refresh (timer keeps counting by wall-clock!)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = sessionStorage.getItem('emous_active_game_v1');
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved?.activeMatch?.matchId) {
        const elapsedQSec = Math.floor(
          (Date.now() - (saved.questionStartedAt || Date.now())) / 1000
        );
        const rem = Math.max(0, GAME_SECONDS_PER_QUESTION - elapsedQSec);
        setActiveScreen('game');
        setActiveMatch(saved.activeMatch);
        setQIndex(saved.qIndex || 0);
        setGameAnswers(Array.isArray(saved.gameAnswers) ? saved.gameAnswers : []);
        quizStartMsRef.current = saved.quizStartedAt || Date.now();
        questionStartMsRef.current = saved.questionStartedAt || Date.now();
        setQTimer(rem);
      } else if (saved?.pendingInviteMatch?.matchId) {
        setActiveScreen('game');
        setPendingInviteMatch(saved.pendingInviteMatch);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (activeMatch) {
      sessionStorage.setItem(
        'emous_active_game_v1',
        JSON.stringify({
          activeMatch,
          qIndex,
          gameAnswers,
          quizStartedAt: quizStartMsRef.current,
          questionStartedAt: questionStartMsRef.current,
        })
      );
    } else if (pendingInviteMatch) {
      sessionStorage.setItem(
        'emous_active_game_v1',
        JSON.stringify({ pendingInviteMatch })
      );
    } else {
      sessionStorage.removeItem('emous_active_game_v1');
    }
  }, [activeMatch, pendingInviteMatch, qIndex, gameAnswers]);

  const finishWebQuiz = useCallback(
    async (matchId: string, finalAnswers: number[]) => {
      const elapsed = Math.max(1000, Date.now() - quizStartMsRef.current);
      setLoadingGame(true);
      try {
        const res = await submitWebGame({
          matchId,
          answers: finalAnswers,
          totalTimeMs: elapsed,
        });
        setActiveMatch(null);
        setGameResult(res);
        loadWebGameStatus();
        if (res.wonPrize) {
          showToast(`🏆 YOU WON ₦1,000! Code: ${res.winningCode}`);
        }
      } catch (err: any) {
        showToast(err?.message || 'Could not submit answers.');
        setActiveMatch(null);
      } finally {
        setLoadingGame(false);
      }
    },
    [loadWebGameStatus, showToast]
  );

  const handleSelectWebAnswer = useCallback(
    (choiceIdx: number) => {
      if (!activeMatch) return;
      const nextAnswers = [...gameAnswers, choiceIdx];
      if (qIndex + 1 < activeMatch.questions.length) {
        questionStartMsRef.current = Date.now();
        setGameAnswers(nextAnswers);
        setQIndex(qIndex + 1);
        setQTimer(GAME_SECONDS_PER_QUESTION);
      } else {
        finishWebQuiz(activeMatch.matchId, nextAnswers);
      }
    },
    [activeMatch, gameAnswers, qIndex, finishWebQuiz]
  );

  useEffect(() => {
    if (!activeMatch) return;
    if (qTimer <= 0) {
      handleSelectWebAnswer(-1);
      return;
    }
    const t = setTimeout(() => setQTimer((prev) => prev - 1), 1000);
    return () => clearTimeout(t);
  }, [activeMatch, qTimer, handleSelectWebAnswer]);

  // 4 Heavy Youth Energetic Theme Songs (Web Audio API Synth) while playing
  useEffect(() => {
    if (!activeMatch || !gameMusicEnabled || typeof window === 'undefined') return;
    const ctx = getUnlockedAudioContext();
    if (!ctx) return;

    const presets: Record<
      GameThemeSongId,
      { intervalMs: number; bass: number[]; lead: number[]; wave: OscillatorType }
    > = {
      afro_bounce: {
        intervalMs: 220,
        bass: [110, 0, 130.81, 110, 146.83, 0, 130.81, 98],
        lead: [440, 523.25, 659.25, 587.33, 659.25, 783.99, 659.25, 523.25],
        wave: 'triangle',
      },
      trap_808: {
        intervalMs: 185,
        bass: [65.41, 65.41, 0, 77.78, 65.41, 0, 98, 77.78],
        lead: [311.13, 392, 466.16, 392, 523.25, 466.16, 392, 311.13],
        wave: 'sawtooth',
      },
      amapiano_log: {
        intervalMs: 240,
        bass: [82.41, 0, 82.41, 98, 0, 110, 98, 82.41],
        lead: [329.63, 440, 493.88, 659.25, 493.88, 440, 392, 329.63],
        wave: 'sine',
      },
      cyber_arcade: {
        intervalMs: 165,
        bass: [98, 98, 123.47, 146.83, 164.81, 146.83, 123.47, 98],
        lead: [587.33, 739.99, 880, 987.77, 880, 739.99, 659.25, 587.33],
        wave: 'square',
      },
    };

    const cfg = presets[gameThemeSong] || presets.afro_bounce;
    let step = 0;

    const playBeat = () => {
      try {
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const now = ctx.currentTime;
        const bassFreq = cfg.bass[step % cfg.bass.length];
        const leadFreq = cfg.lead[step % cfg.lead.length];

        if (bassFreq > 0) {
          const bassOsc = ctx.createOscillator();
          const bassGain = ctx.createGain();
          bassOsc.type = 'triangle';
          bassOsc.frequency.setValueAtTime(bassFreq, now);
          bassGain.gain.setValueAtTime(0.11, now);
          bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
          bassOsc.connect(bassGain);
          bassGain.connect(ctx.destination);
          bassOsc.start(now);
          bassOsc.stop(now + 0.2);
        }

        const leadOsc = ctx.createOscillator();
        const leadGain = ctx.createGain();
        leadOsc.type = cfg.wave;
        leadOsc.frequency.setValueAtTime(leadFreq, now);
        leadGain.gain.setValueAtTime(0.045, now);
        leadGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        leadOsc.connect(leadGain);
        leadGain.connect(ctx.destination);
        leadOsc.start(now);
        leadOsc.stop(now + 0.14);

        step += 1;
      } catch {}
    };

    playBeat();
    const interval = setInterval(playBeat, cfg.intervalMs);
    return () => clearInterval(interval);
  }, [activeMatch, gameMusicEnabled, gameThemeSong]);

  const handleStartWebGame = async (
    mode: GameMode,
    action: 'create' | 'automatch' | 'join' = 'create',
    inviteCode?: string
  ) => {
    if (loadingGame) return;
    setLoadingGame(true);
    setGameResult(null);
    try {
      const key =
        testerKey ||
        (typeof window !== 'undefined'
          ? sessionStorage.getItem('emous_tester_key') || ''
          : '');
      const res = await startWebGame({
        handle: identity?.handle || 'GoldenWizard',
        mode,
        topic: gameTopic,
        action,
        inviteCode,
        testerKey: key || undefined,
      });
      setConfirmQuitGame(false);
      const matchPayload = {
        matchId: res.matchId,
        inviteCode: res.inviteCode,
        mode: res.mode,
        topic: res.topic,
        questions: res.questions,
      };
      if (mode === 'vs_player' && action === 'create') {
        // Show Invite Code FIRST so user can share it before starting their 10s timer
        setPendingInviteMatch(matchPayload);
        loadWebGameStatus();
      } else {
        setPendingInviteMatch(null);
        setActiveMatch(matchPayload);
        setGameAnswers([]);
        setQIndex(0);
        setQTimer(res.secondsPerQuestion || GAME_SECONDS_PER_QUESTION);
        quizStartMsRef.current = Date.now();
        questionStartMsRef.current = Date.now();
      }
    } catch (err: any) {
      showToast(err?.message || 'Cannot start game right now.');
    } finally {
      setLoadingGame(false);
    }
  };

  const handleConfirmQuitWebGame = async () => {
    if (!activeMatch) return;
    const matchId = activeMatch.matchId;
    setActiveMatch(null);
    setConfirmQuitGame(false);
    await quitWebGame(matchId);
    loadWebGameStatus();
    showToast('Round forfeited. Counts toward daily limit.');
  };

  const handleCheckWebOpponent = async () => {
    if (!gameResult) return;
    try {
      const res = await pollWebGameMatch(gameResult.matchId);
      if (res.status === 'completed') {
        setGameResult((prev) =>
          prev
            ? {
                ...prev,
                waitingForOpponent: false,
                wonPrize: res.wonPrize,
                winningCode: res.winningCode,
                outcomeMessage: res.wonPrize
                  ? `🏆 YOU WON ₦1,000! Code: ${res.winningCode}`
                  : `@${res.winnerHandle || 'Opponent'} won this 1v1 round.`,
              }
            : null
        );
        loadWebGameStatus();
      } else {
        showToast('Opponent has not finished yet.');
      }
    } catch {
      showToast('Could not check opponent status.');
    }
  };

  // Wow Feature #6: Street Cred & Karma Score calculated from user's activity
  const myPosts = posts.filter(
    (p) => p.authorHandle.toLowerCase() === currentHandle.toLowerCase()
  );
  const myReactionsReceived = myPosts.reduce(
    (sum, p) =>
      sum +
      (p.reactions?.fire || 0) +
      (p.reactions?.skull || 0) +
      (p.reactions?.eyes || 0) +
      (p.reactions?.heart || 0),
    0
  );
  const myCommentsReceived = myPosts.reduce(
    (sum, p) => sum + (p.commentsCount ?? p.comments?.length ?? 0),
    0
  );
  const streetCred = calculateStreetCred({
    postsCount: myPosts.length,
    reactionsReceived: myReactionsReceived,
    commentsReceived: myCommentsReceived,
    inboxReceived: inboxMessages.length,
  });

  // Live NLP preview for the Post Composer
  const liveComposerClassification = classifyPostTopics(
    draftContent,
    draftTagMode === 'AUTO' ? undefined : draftTagMode
  );

  // Load Feed Posts (Supports dynamic tag or trending phrase filtering + background silent refresh)
  const loadFeed = useCallback(
    async (silent = false) => {
      if (!silent) setIsLoadingFeed(true);
      try {
        const data = await fetchPosts({
          mode: feedMode,
          tag: selectedTag === 'All' ? undefined : selectedTag,
          phrase: selectedPhrase || undefined,
          lat: coords.lat,
          lng: coords.lng,
        });
        if (Array.isArray(data.popularTags) && data.popularTags.length > 0) {
          setDynamicTags(Array.from(new Set(data.popularTags)));
        }
        if (Array.isArray(data.trendingTags)) {
          setTrendingTags(data.trendingTags);
        }
        if (Array.isArray(data.trendingPhrases)) {
          setTrendingPhrases(data.trendingPhrases);
        }

        // Merge any locally created posts that aren't in the server list yet so user's posts never vanish,
        // and automatically sync any offline/pre-MongoDB local posts up to the permanent MongoDB Atlas cloud!
        let localCreatedPosts: PostDTO[] = [];
        if (typeof window !== 'undefined') {
          try {
            localCreatedPosts = JSON.parse(
              localStorage.getItem(STORAGE_POSTS_CACHE) || '[]'
            );
          } catch {}
        }
        const serverIds = new Set(data.posts.map((p) => p._id));
        const serverContents = new Set(
          data.posts.map((p) => p.content.trim().toLowerCase())
        );
        const combinedPosts = [...data.posts];
        for (const lp of localCreatedPosts) {
          if (!lp || !lp._id || lp.isHidden) continue;
          // Only keep/sync true unsynced offline drafts (local-*); never resurrect server posts deleted by Admin
          if (!String(lp._id).startsWith('local-')) continue;
          const normalizedContent = (lp.content || '').trim().toLowerCase();
          if (serverIds.has(lp._id) || serverContents.has(normalizedContent)) {
            continue;
          }
          // If this post was created while offline or before MongoDB Atlas was connected, push it to the cloud once
          if (
            selectedTag === 'All' &&
            !selectedPhrase &&
            lp.content &&
            lp.content.trim().length >= 2
          ) {
            serverContents.add(normalizedContent);
            createPost({
              content: lp.content,
              tag: lp.tag || 'AUTO',
              background: lp.background || CURATED_GRADIENTS[0],
              authorHandle: lp.authorHandle,
              poll:
                lp.poll?.optionA?.text && lp.poll?.optionB?.text
                  ? {
                      optionA: lp.poll.optionA.text,
                      optionB: lp.poll.optionB.text,
                    }
                  : undefined,
              qaCard: lp.qaCard,
            }).catch(() => {});
          }
          if (
            selectedTag === 'All' ||
            lp.tag?.toLowerCase() === selectedTag.toLowerCase() ||
            lp.categories?.some(
              (c) => c.toLowerCase() === selectedTag.toLowerCase()
            )
          ) {
            combinedPosts.unshift(lp);
          }
        }

        const rxCache = getLocalRxCache();
        const merged = combinedPosts
          .map((post) => {
            const entry = rxCache[post._id];
            return entry
              ? {
                  ...post,
                  reactions: entry.reactions || post.reactions,
                  // Strictly max 1 reaction per user per post
                  myReactions: Array.isArray(entry.myReactions)
                    ? entry.myReactions.slice(0, 1)
                    : post.myReactions?.slice(0, 1) || [],
                }
              : post;
          })
          .sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );

        // Ring & vibrate if a new anonymous confession (NOT RSS news) arrived during background auto-refresh
        const newestId = merged[0]?._id || null;
        if (
          silent &&
          prevFeedTopIdRef.current &&
          newestId &&
          newestId !== prevFeedTopIdRef.current &&
          !isLiveNewsPost(merged[0])
        ) {
          fireBellAlert('🔔 New anonymous confession just dropped on the feed!');
        }
        if (newestId) {
          prevFeedTopIdRef.current = newestId;
        }

        setPosts(merged);
        setLastUpdatedLabel('Synced just now');

        // If user opened a shared subject URL like /feed/work-i-have-a-confession-hr-is-so-beautiful,
        // automatically open that post's Whisper Comments modal on initial load!
        if (typeof window !== 'undefined' && !silent) {
          const pathMatch = window.location.pathname.match(/^\/feed\/([^/?#]+)/i);
          const topicParam =
            pathMatch?.[1] ||
            new URLSearchParams(window.location.search).get('topic') ||
            '';
          if (topicParam) {
            const cleanSlug = decodeURIComponent(topicParam).toLowerCase();
            const foundPost = merged.find(
              (p) => buildPostSubjectSlug(p).toLowerCase() === cleanSlug
            );
            if (foundPost) {
              setActiveCommentPost((prev) => prev || foundPost);
            }
          }
        }

        // Feed items NEVER burn — store permanently without slicing
        if (
          typeof window !== 'undefined' &&
          selectedTag === 'All' &&
          !selectedPhrase
        ) {
          localStorage.setItem(STORAGE_POSTS_CACHE, JSON.stringify(merged));
        }
      } catch {
        if (typeof window !== 'undefined' && !silent) {
          try {
            const cached = JSON.parse(
              localStorage.getItem(STORAGE_POSTS_CACHE) || '[]'
            );
            if (cached.length > 0) setPosts(cached);
          } catch {}
        }
      } finally {
        if (!silent) setIsLoadingFeed(false);
      }
    },
    [feedMode, selectedTag, selectedPhrase, coords]
  );

  useEffect(() => {
    loadFeed(false);
  }, [loadFeed]);

  // Load Trending Radar Data
  const loadTrending = useCallback(async () => {
    const stats = await fetchTrendingData(trendingPeriod);
    setTrendingTags(stats.trendingTags);
    setTrendingPhrases(stats.trendingPhrases);
    if (stats.dynamicTags?.length > 0) {
      setDynamicTags(stats.dynamicTags);
    }
  }, [trendingPeriod]);

  useEffect(() => {
    loadTrending();
  }, [loadTrending]);

  // Load Inbox Messages + Build Live Notifications
  const loadInbox = useCallback(
    async (isPoll = false) => {
      if (!currentHandle) return;
      const inboxKey = `${STORAGE_INBOX_CACHE}_${currentHandle.toLowerCase()}`;
      try {
        const data = await fetchInbox(currentHandle);
        const nextCount = data.messages.length;

        if (
          isPoll &&
          prevInboxCountRef.current !== null &&
          nextCount > prevInboxCountRef.current
        ) {
          fireBellAlert(
            `🔔 New secret confession just arrived for @${currentHandle}!`
          );
        }
        prevInboxCountRef.current = nextCount;

        setInboxMessages(data.messages);
        setUnreadCount(data.unreadCount);
        if (
          !demoGoldenWizardMode &&
          Array.isArray(data.handleHistory) &&
          data.handleHistory.length > 0
        ) {
          setHandleHistory(data.handleHistory);
        }

        // Build Notification Bell Feed from Inbox notes & trending velocity
        const inboxNotifs: ActivityNotification[] = data.messages
          .slice(0, 6)
          .map((m) => ({
            id: `notif-inbox-${m._id}`,
            type: 'inbox',
            title: m.isRead
              ? `✉️ Secret note for @${currentHandle}`
              : `🔥 New Unread Secret for @${currentHandle}`,
            subtitle: `“${m.question.slice(0, 75)}${
              m.question.length > 75 ? '...' : ''
            }”`,
            targetScreen: 'inbox',
            createdAt: m.createdAt,
            isRead: m.isRead,
          }));

        setNotifications(inboxNotifs);

        if (typeof window !== 'undefined') {
          localStorage.setItem(
            inboxKey,
            JSON.stringify(data.messages.slice(0, 80))
          );
        }
      } catch {
        if (typeof window !== 'undefined') {
          try {
            const cached = JSON.parse(localStorage.getItem(inboxKey) || '[]');
            if (cached.length > 0) setInboxMessages(cached);
          } catch {}
        }
      }
    },
    [currentHandle, soundEnabled, showToast]
  );

  // Automatic Background Refresh for BOTH Feed (10s) and Inbox (6s)
  useEffect(() => {
    loadInbox(false);
    const inboxInterval = setInterval(() => {
      loadInbox(true);
    }, 6000);
    const feedInterval = setInterval(() => {
      if (!isComposerOpen && !activeStoryMsg && !activeCommentPost) {
        loadFeed(true);
        loadTrending();
      }
    }, 8000);

    const handleVisibilityOrFocus = () => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible' &&
        !isComposerOpen &&
        !activeStoryMsg &&
        !activeCommentPost
      ) {
        loadFeed(true);
        loadInbox(true);
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', handleVisibilityOrFocus);
      document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    }

    return () => {
      clearInterval(inboxInterval);
      clearInterval(feedInterval);
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', handleVisibilityOrFocus);
        document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      }
    };
  }, [loadInbox, loadFeed, loadTrending, isComposerOpen, activeStoryMsg, activeCommentPost]);

  // EXCLUSIVE SINGLE REACTION HANDLER (1 User = Max 1 Reaction Per Post)
  const handleSingleReaction = async (post: PostDTO, type: ReactionType) => {
    // 1. Optimistic Update: Remove any previous reaction on this post before toggling the new one
    setPosts((prev) =>
      prev.map((p) => {
        if (p._id !== post._id) return p;
        const nextRx = {
          ...(p.reactions || { fire: 0, skull: 0, eyes: 0, heart: 0 }),
        };
        const currentMy = Array.isArray(p.myReactions) ? p.myReactions : [];
        const alreadyHadThis = currentMy.includes(type);

        // Decrement any previously active reaction on this post
        for (const prevType of currentMy) {
          nextRx[prevType] = Math.max(0, (nextRx[prevType] || 1) - 1);
        }

        let nextMy: ReactionType[] = [];
        if (!alreadyHadThis) {
          nextRx[type] = (nextRx[type] || 0) + 1;
          nextMy = [type];
        }

        try {
          const cache = getLocalRxCache();
          cache[post._id] = { reactions: nextRx, myReactions: nextMy };
          localStorage.setItem(STORAGE_REACTIONS_CACHE, JSON.stringify(cache));
        } catch {}

        return {
          ...p,
          reactions: nextRx,
          myReactions: nextMy,
        };
      })
    );

    // 2. Sync with Backend API (which also enforces 1 reaction per deviceId per post)
    try {
      const res = await reactToPost(post._id, type);
      const singleMy = Array.isArray(res.myReactions)
        ? res.myReactions.slice(0, 1)
        : [];
      try {
        const cache = getLocalRxCache();
        cache[post._id] = {
          reactions: res.reactions,
          myReactions: singleMy,
        };
        localStorage.setItem(STORAGE_REACTIONS_CACHE, JSON.stringify(cache));
      } catch {}

      setPosts((prev) =>
        prev.map((p) =>
          p._id === post._id
            ? {
                ...p,
                reactions: res.reactions,
                myReactions: singleMy,
              }
            : p
        )
      );
    } catch {}
  };

  const handleSelectNearMe = () => {
    setFeedMode('near');
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setCoords({ lat, lng });
          setGpsStatus(
            `📍 Exact GPS (${lat.toFixed(4)}, ${lng.toFixed(4)}) • 5-mi radius`
          );
        },
        async () => {
          try {
            const res = await fetch('https://ipapi.co/json/');
            if (res.ok) {
              const data = await res.json();
              if (data.latitude && data.longitude) {
                setCoords({
                  lat: Number(data.latitude),
                  lng: Number(data.longitude),
                });
                const locName = [data.city, data.country_code]
                  .filter(Boolean)
                  .join(', ');
                setGpsStatus(
                  `📍 ${locName || 'Detected Location'} (${Number(
                    data.latitude
                  ).toFixed(3)}, ${Number(data.longitude).toFixed(
                    3
                  )}) • 5-mi radius`
                );
              }
            }
          } catch {}
        },
        { enableHighAccuracy: true, timeout: 6000 }
      );
    }
  };

  const handleShuffleBackground = async () => {
    setIsShuffling(true);
    const nextBg = await shuffleCardBackground(draftBg.id);
    setDraftBg(nextBg);
    setIsShuffling(false);
  };

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftContent.trim()) return;
    setIsPublishing(true);
    try {
      const hasValidPoll =
        enablePollDraft && pollOptionA.trim() && pollOptionB.trim();
      const created = await createPost({
        content: draftContent.trim(),
        tag:
          draftTagMode === 'AUTO'
            ? liveComposerClassification.primaryTag
            : draftTagMode,
        background: draftBg,
        authorHandle: currentHandle,
        lat: coords.lat,
        lng: coords.lng,
        poll: hasValidPoll
          ? { optionA: pollOptionA.trim(), optionB: pollOptionB.trim() }
          : undefined,
      });
      setPosts((prev) => {
        const next = [created, ...prev];
        prevFeedTopIdRef.current = created._id;
        if (typeof window !== 'undefined') {
          try {
            // Permanent feed storage — never burns or truncates
            localStorage.setItem(STORAGE_POSTS_CACHE, JSON.stringify(next));
          } catch {}
        }
        return next;
      });
      if (!dynamicTags.includes(created.tag)) {
        setDynamicTags((prev) => [created.tag, ...prev]);
      }
      setDraftContent('');
      setDraftTagMode('AUTO');
      setEnablePollDraft(false);
      setPollOptionA('');
      setPollOptionB('');
      setIsComposerOpen(false);
      loadTrending();
      showToast(
        `🔥 Auto-categorized under ${created.tag} & dropped to the feed!`
      );
    } catch (err: any) {
      showToast(err.message || 'Could not post');
    } finally {
      setIsPublishing(false);
    }
  };

  // Wow Feature #1: Drop an Anonymous Inbox Q&A Directly to the Public Visual Feed as a Dual Q&A Card!
  const handleDropQaToPublicFeed = async () => {
    if (!activeStoryMsg) return;
    const cleanReply = replyText.trim() || '🤫🔥';
    const combinedContent = `🤫 Q: "${activeStoryMsg.question}" — ⚡ A: ${cleanReply}`.slice(
      0,
      300
    );

    setIsSavingReply(true);
    try {
      await replyToInboxMessage(activeStoryMsg._id, cleanReply, storyThemeId);
      const created = await createPost({
        content: combinedContent,
        background: CURATED_GRADIENTS[0],
        authorHandle: currentHandle,
        lat: coords.lat,
        lng: coords.lng,
        qaCard: {
          question: activeStoryMsg.question,
          reply: cleanReply,
        },
      });
      setPosts((prev) => [created, ...prev]);
      setActiveStoryMsg(null);
      setActiveScreen('feed');
      showToast('🚀 Q&A published to the Public Feed for everyone to read!');
    } catch {
      showToast('Could not publish Q&A to feed');
    } finally {
      setIsSavingReply(false);
    }
  };

  // Wow Feature #5: Vote on a 2-Option Poll on a Feed Card
  const handleVotePoll = async (post: PostDTO, option: 'A' | 'B') => {
    if (!post.poll) return;
    // 1. Optimistic update
    setPosts((prev) =>
      prev.map((p) => {
        if (p._id !== post._id || !p.poll) return p;
        const prevVote = p.poll.myVote;
        let votesA = p.poll.optionA.votes;
        let votesB = p.poll.optionB.votes;
        if (prevVote === 'A') votesA = Math.max(0, votesA - 1);
        if (prevVote === 'B') votesB = Math.max(0, votesB - 1);
        if (option === 'A') votesA += 1;
        if (option === 'B') votesB += 1;
        return {
          ...p,
          poll: {
            optionA: { ...p.poll.optionA, votes: votesA },
            optionB: { ...p.poll.optionB, votes: votesB },
            totalVotes: votesA + votesB,
            myVote: option,
          },
        };
      })
    );

    try {
      const res = await voteOnPostPoll(post._id, option);
      setPosts((prev) =>
        prev.map((p) => (p._id === post._id ? { ...p, poll: res.poll } : p))
      );
    } catch {}
  };

  // Wow Feature #2: Submit an Anonymous Whisper Comment under a post
  const handleAddWhisperComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCommentPost || !commentText.trim()) return;
    try {
      const res = await addPostComment(
        activeCommentPost._id,
        commentText.trim(),
        currentHandle
      );
      setPosts((prev) =>
        prev.map((p) =>
          p._id === activeCommentPost._id
            ? {
                ...p,
                comments: res.comments,
                commentsCount: res.commentsCount,
              }
            : p
        )
      );
      setActiveCommentPost((prev) =>
        prev
          ? {
              ...prev,
              comments: res.comments,
              commentsCount: res.commentsCount,
            }
          : null
      );
      setCommentText('');
      showToast('💬 Anonymous whisper reply added!');
    } catch {
      showToast('Could not add whisper reply');
    }
  };

  const handleFlagPost = async (postId: string) => {
    try {
      const res = await flagPost(postId);
      if (res.isHidden) {
        setPosts((prev) => prev.filter((p) => p._id !== postId));
        showToast('🛡️ Post reached 3 flags and was auto-hidden!');
      } else {
        setPosts((prev) =>
          prev.map((p) =>
            p._id === postId
              ? { ...p, flagsCount: res.flagsCount, isFlaggedByMe: true }
              : p
          )
        );
        showToast(`🚩 Reported (${res.flagsCount}/3 flags to auto-hide)`);
      }
    } catch {
      showToast('Failed to report post');
    }
  };

  const handleCopyInboxLink = () => {
    const cleanUrl = buildInboxShareUrl(currentHandle);
    navigator.clipboard?.writeText(cleanUrl);
    setCopiedLink(true);
    showToast(`🔗 Copied: ${cleanUrl}`);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleOpenStoryGenerator = (msg: InboxMessageDTO) => {
    setActiveStoryMsg(msg);
    setReplyText(msg.reply || '');
    setStoryThemeId(msg.themeId || 'story-pink-lime');

    // Wow Feature #3: If message is marked "Burn After Reading" and was already read once, warn user
    if (msg.burnAfterReading && msg.isRead) {
      showToast('💣 Flash Burn Note: Self-destructs when closed!');
    }
  };

  const handleSaveReplyAndShare = async (
    downloadMode: 'story' | 'clean-only'
  ) => {
    if (!activeStoryMsg) return;
    const cleanReply = replyText.trim();
    setIsSavingReply(true);
    try {
      let questionText = activeStoryMsg.question;
      let savedReply = activeStoryMsg.reply || '';

      if (cleanReply.length > 0) {
        const updated = await replyToInboxMessage(
          activeStoryMsg._id,
          cleanReply,
          storyThemeId
        );
        setActiveStoryMsg(updated);
        setInboxMessages((prev) =>
          prev.map((m) => (m._id === updated._id ? updated : m))
        );
        questionText = updated.question;
        savedReply = updated.reply || cleanReply;
      }

      if (downloadMode === 'clean-only') {
        downloadCleanMessagePng({
          handle: currentHandle,
          question: questionText,
          reply: savedReply,
          themeId: storyThemeId,
        });
        showToast('🖼️ Downloaded clean message image (.png)!');
      } else {
        downloadStoryPng({
          handle: currentHandle,
          question: questionText,
          reply: savedReply,
          themeId: storyThemeId,
        });
        showToast('📸 Downloaded 9:16 Story image (.png)!');
      }
    } catch {
      showToast('Could not save or download image');
    } finally {
      setIsSavingReply(false);
    }
  };

  const handleSubmitRewardClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hostSession) return;
    setIsSubmittingClaim(true);
    try {
      const res = await submitRewardClaim({
        sessionCode: hostSession.sessionCode,
        groupName: groupNameInput.trim() || hostSession.groupName || 'WhatsApp Group',
        bankName: claimBankName,
        accountNumber: claimAccountNumber.trim(),
        accountName: claimAccountName.trim(),
        whatsappNumber: claimWhatsappNumber.trim(),
      });
      setHostSession(res.session);
      setIsClaimModalOpen(false);
      showToast(res.message);
    } catch (err: any) {
      showToast(err?.message || 'Could not submit reward claim');
    } finally {
      setIsSubmittingClaim(false);
    }
  };

  const handleFlagInboxItem = async (msgId: string) => {
    try {
      const res = await flagInboxMessage(msgId, true);
      if (res.isHidden) {
        setInboxMessages((prev) => prev.filter((m) => m._id !== msgId));
        showToast('🛡️ Message hidden from your inbox.');
      }
    } catch {
      showToast('Could not flag message');
    }
  };

  const activeStoryTheme =
    STORY_COLOR_PAIRS.find((t) => t.id === storyThemeId) ||
    STORY_COLOR_PAIRS[0];

  const totalUnreadNotifications =
    unreadCount + notifications.filter((n) => !n.isRead).length;

  return (
    <div className="min-h-screen pb-28">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-4 right-4 left-4 sm:left-auto z-50 bg-emous-lime text-black font-display font-extrabold text-xs sm:text-sm px-5 py-3 rounded-2xl flyer-card text-center animate-bounce">
          {toast}
        </div>
      )}

      {/* Top Streetwear Navigation Header with Mobile-Responsive Bell Icon */}
      <header className="sticky top-0 z-30 bg-emous-bg/95 backdrop-blur-md border-b-4 border-black">
        <div className="max-w-5xl mx-auto px-2.5 sm:px-4 py-2 sm:py-3.5 space-y-2 sm:space-y-0 sm:flex sm:items-center sm:justify-between gap-2">
          {/* Top Row on Mobile: Compact Logo + Handle + Bell Icon (fits 320px-375px without horizontal scroll) */}
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <button
                onClick={() => {
                  setActiveScreen('feed');
                  setSelectedTag('All');
                  setSelectedPhrase('');
                }}
                className="bg-emous-lime text-black font-display font-extrabold text-base sm:text-2xl px-2.5 sm:px-4 py-0.5 sm:py-1 rounded-xl sm:rounded-2xl flyer-btn tracking-tight inline-flex items-center gap-1 shrink-0"
              >
                <span>emous</span>
              </button>

              <div className="flex items-center gap-1 bg-emous-surface border-2 border-black rounded-full px-2 py-0.5 min-w-0 max-w-full overflow-hidden">
                <span className="w-1.5 h-1.5 rounded-full bg-emous-lime animate-pulse shrink-0" />
                <span className="text-[10px] sm:text-xs font-extrabold text-emous-yellow truncate max-w-[78px] sm:max-w-[135px]">
                  @{currentHandle}
                </span>
                <span
                  title={`${streetCred.tier} • ${streetCred.score} Street Cred`}
                  className="bg-black text-emous-lime text-[9px] sm:text-[10px] font-extrabold px-1.5 py-0.2 rounded-full border border-emous-lime/40 shrink-0"
                >
                  {streetCred.emoji} {streetCred.score}
                </span>
                <button
                  onClick={() => setIsHandleSwitcherOpen(true)}
                  title="Switch or roll a new handle (Your previous handles & inbox stay saved!)"
                  className="text-neutral-400 hover:text-emous-pink shrink-0"
                >
                  <RefreshCw className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5" />
                </button>
              </div>
            </div>

            {/* Direct 1-Tap Notification Sound Toggle + Active Notification Bell */}
            <div className="relative shrink-0 flex items-center gap-1">
              <button
                onClick={toggleBellSound}
                className={`p-1.5 sm:p-2 rounded-xl flyer-btn inline-flex items-center justify-center ${
                  soundEnabled
                    ? 'bg-emous-surface text-emous-lime hover:bg-neutral-800'
                    : 'bg-emous-surface text-neutral-400 hover:bg-neutral-800'
                }`}
                title={soundEnabled ? 'Bell Sound: ON (Tap to mute)' : 'Bell Sound: OFF (Tap to unmute)'}
              >
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />
                ) : (
                  <VolumeX className="w-4 h-4 sm:w-5 sm:h-5" />
                )}
              </button>

              <button
                onClick={() => {
                  getUnlockedAudioContext();
                  if (soundEnabled) triggerDeviceVibration(25);
                  setIsNotifOpen((prev) => !prev);
                }}
                className={`p-1.5 sm:p-2 rounded-xl flyer-btn relative inline-flex items-center justify-center ${
                  isBellRinging ? 'bell-ringing bg-emous-pink text-white' : ''
                } ${
                  isNotifOpen
                    ? 'bg-emous-yellow text-black'
                    : 'bg-emous-surface text-white hover:bg-neutral-800'
                }`}
                title="Live Notifications (Rings & Vibrates when ON)"
              >
                <Bell
                  className={`w-4 h-4 sm:w-5 sm:h-5 ${
                    isBellRinging ? 'bell-ringing' : ''
                  }`}
                />
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 bg-emous-pink text-white border-2 border-black text-[9px] font-extrabold px-1.5 rounded-full animate-pulse">
                    {unreadCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Primary Screen Switcher: 5 Tabs (Feed | Trends | Play | Inbox | Card) — stacked cleanly on mobile */}
          <div className="grid grid-cols-5 sm:flex items-center gap-1 sm:gap-2 w-full sm:w-auto">
            <button
              onClick={() => setActiveScreen('feed')}
              className={`min-w-0 px-0.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl font-display font-extrabold text-[9px] sm:text-xs uppercase flyer-btn flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 ${
                activeScreen === 'feed'
                  ? 'bg-emous-pink text-white'
                  : 'bg-emous-surface text-white'
              }`}
            >
              <Flame className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />
              <span className="truncate max-w-full">Feed</span>
            </button>

            <button
              onClick={() => {
                setActiveScreen('trending');
                loadTrending();
              }}
              className={`min-w-0 px-0.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl font-display font-extrabold text-[9px] sm:text-xs uppercase flyer-btn flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 ${
                activeScreen === 'trending'
                  ? 'bg-emous-yellow text-black'
                  : 'bg-emous-surface text-white'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />
              <span className="truncate max-w-full">Trends</span>
            </button>

            <button
              onClick={() => setActiveScreen('game')}
              className={`min-w-0 px-0.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl font-display font-extrabold text-[9px] sm:text-xs uppercase flyer-btn flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 ${
                activeScreen === 'game'
                  ? 'bg-emous-lime text-black'
                  : 'bg-emous-surface text-white'
              }`}
            >
              <Gamepad2 className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />
              <span className="truncate max-w-full">Play</span>
            </button>

            <button
              onClick={() => setActiveScreen('inbox')}
              className={`min-w-0 px-0.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl font-display font-extrabold text-[9px] sm:text-xs uppercase flyer-btn flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 relative ${
                activeScreen === 'inbox'
                  ? 'bg-emous-lime text-black'
                  : 'bg-emous-surface text-white'
              }`}
            >
              <MessageSquareHeart className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />
              <span className="truncate max-w-full">Inbox</span>
              {inboxMessages.length > 0 && (
                <span className="absolute -top-1 -right-0.5 sm:static bg-emous-pink text-white border border-black text-[8px] sm:text-[9px] font-extrabold px-1 rounded-full shrink-0">
                  {inboxMessages.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setIsComposerOpen(true)}
              className="min-w-0 bg-emous-yellow text-black font-display font-extrabold text-[9px] sm:text-xs px-0.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl flyer-btn uppercase flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1"
            >
              <Plus className="w-3.5 h-3.5 stroke-[3] shrink-0" />
              <span className="truncate max-w-full">Card</span>
            </button>
          </div>
        </div>

        {/* Active Notification Bell Drawer Dropdown */}
        {isNotifOpen && (
          <div className="max-w-md ml-auto mr-3 sm:mr-6 mb-3 bg-emous-surface rounded-2xl p-4 flyer-card space-y-3 border-2 border-black z-50">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="bg-emous-lime text-black font-display font-extrabold text-[10px] px-2.5 py-0.5 rounded-full border border-black uppercase">
                  🔔 LIVE ACTIVITY
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={toggleBellSound}
                  className="bg-black text-xs px-2.5 py-1 rounded-lg border border-white/20 inline-flex items-center gap-1 font-bold"
                  title="Toggle notification ring & vibration"
                >
                  {soundEnabled ? (
                    <>
                      <Volume2 className="w-3.5 h-3.5 text-emous-lime" />
                      <span className="text-[10px]">On</span>
                    </>
                  ) : (
                    <>
                      <VolumeX className="w-3.5 h-3.5 text-neutral-400" />
                      <span className="text-[10px]">Off</span>
                    </>
                  )}
                </button>
                <button
                  onClick={() => {
                    triggerDeviceVibration([220, 80, 260, 80, 300]);
                    if (
                      typeof Notification !== 'undefined' &&
                      Notification.permission === 'default'
                    ) {
                      Notification.requestPermission().catch(() => {});
                    }
                    fireBellAlert('🔔 Testing Bell Ring & Vibration!');
                  }}
                  className="bg-emous-yellow text-black text-[10px] font-display font-extrabold px-2 py-1 rounded-lg border border-black uppercase"
                  title="Test Ring & Vibration"
                >
                  🔔 Test Ring
                </button>
                <button
                  onClick={() => setIsNotifOpen(false)}
                  className="bg-black text-white px-2 py-0.5 rounded-lg text-xs font-bold"
                >
                  ✕
                </button>
              </div>
            </div>

            {typeof window !== 'undefined' &&
              typeof Notification !== 'undefined' &&
              Notification.permission === 'default' && (
                <button
                  type="button"
                  onClick={() => {
                    triggerDeviceVibration(80);
                    Notification.requestPermission()
                      .then((perm) => {
                        if (perm === 'granted') {
                          showToast('📳 OS Vibration & Push Notifications Enabled!');
                        }
                      })
                      .catch(() => {});
                  }}
                  className="w-full bg-black text-emous-lime text-[11px] font-display font-extrabold py-2 px-3 rounded-xl border border-emous-lime/40 uppercase"
                >
                  📳 Tap to Enable Phone Vibrate Alerts (Android)
                </button>
              )}

            {notifications.length === 0 ? (
              <p className="text-xs text-neutral-400 py-3 text-center">
                No notifications yet. Drop your inbox link or post a card!
              </p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {notifications.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => {
                      setActiveScreen(n.targetScreen);
                      setIsNotifOpen(false);
                    }}
                    className="w-full text-left bg-black/75 hover:bg-black p-2.5 rounded-xl border border-white/15 flex items-start justify-between gap-2 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-emous-yellow truncate">
                        {n.title}
                      </p>
                      <p className="text-[11px] text-neutral-300 truncate">
                        {n.subtitle}
                      </p>
                    </div>
                    <span className="text-[10px] text-neutral-400 font-bold shrink-0">
                      {formatRelativeTime(n.createdAt)}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <button
                onClick={() => {
                  loadFeed(false);
                  loadInbox(false);
                  loadTrending();
                  showToast('⚡ Live Feed & Inbox synced!');
                }}
                className="text-[11px] font-extrabold text-emous-lime hover:underline inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Sync Now</span>
              </button>

              <button
                onClick={() => {
                  setActiveScreen('inbox');
                  setIsNotifOpen(false);
                }}
                className="bg-emous-pink text-white font-display font-extrabold text-[10px] px-3 py-1 rounded-lg border border-black uppercase"
              >
                Open Secret Inbox →
              </button>
            </div>
          </div>
        )}
      </header>

      {/* =====================================================================
          SCREEN 1: THE VISUAL FEED ("Dare to Speak!" & 5-Mile Near Me Toggle)
         ===================================================================== */}
      {activeScreen === 'feed' && (
        <main className="max-w-5xl mx-auto px-3 sm:px-4 pt-4 sm:pt-6 space-y-4 sm:space-y-5">
          {/* Feed Mode Toggle Switch + Active GPS / Filter Bar */}
          <div className="bg-emous-surface rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 flyer-card flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4">
            <div className="min-w-0">
              <h1 className="font-display font-extrabold text-xl sm:text-3xl text-white leading-tight">
                {feedMode === 'global'
                  ? 'Dare to Speak!'
                  : '📍 Near Me (5-Mile Radius)'}
              </h1>
              {(selectedPhrase || selectedTag !== 'All') && (
                <div className="mt-1.5 inline-flex items-center gap-2 bg-emous-pink text-white text-xs font-extrabold px-3 py-1 rounded-full border-2 border-black">
                  <span>
                    🔍 Filtering by:{' '}
                    {selectedPhrase ? selectedPhrase : selectedTag}
                  </span>
                  <button
                    onClick={() => {
                      setSelectedPhrase('');
                      setSelectedTag('All');
                    }}
                    className="bg-black text-white px-1.5 rounded-full text-[10px]"
                  >
                    ✕
                  </button>
                </div>
              )}
              {feedMode === 'near' && (
                <p className="text-[11px] sm:text-xs font-bold text-emous-lime mt-0.5 flex items-center gap-1 truncate">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{gpsStatus}</span>
                </p>
              )}
            </div>

            {/* Dual-Feed Toggle Switch */}
            <div className="bg-black p-1 sm:p-1.5 rounded-xl sm:rounded-2xl border-2 border-white/15 grid grid-cols-2 w-full sm:w-auto sm:inline-flex shrink-0">
              <button
                onClick={() => setFeedMode('global')}
                className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg sm:rounded-xl font-display font-extrabold text-[11px] sm:text-xs uppercase transition-all flex items-center justify-center gap-1.5 truncate ${
                  feedMode === 'global'
                    ? 'bg-emous-lime text-black shadow-brutal'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <Globe className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Global Feed</span>
              </button>
              <button
                onClick={handleSelectNearMe}
                className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg sm:rounded-xl font-display font-extrabold text-[11px] sm:text-xs uppercase transition-all flex items-center justify-center gap-1.5 truncate ${
                  feedMode === 'near'
                    ? 'bg-emous-pink text-white shadow-brutal'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Near Me (5mi)</span>
              </button>
            </div>
          </div>

          {/* Visual Content Cards Grid */}
          {isLoadingFeed ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-64 rounded-3xl bg-emous-surface animate-pulse flyer-card"
                />
              ))}
            </div>
          ) : posts.length === 0 ? (
            <div className="bg-emous-surface rounded-3xl p-8 text-center flyer-card space-y-4">
              <p className="font-display font-extrabold text-xl text-emous-yellow">
                No confessions matched{' '}
                {selectedPhrase ? `“${selectedPhrase}”` : selectedTag} yet 👀
              </p>
              <div className="flex justify-center gap-3">
                <button
                  onClick={() => {
                    setSelectedTag('All');
                    setSelectedPhrase('');
                  }}
                  className="bg-white text-black font-display font-extrabold px-5 py-2.5 rounded-2xl flyer-btn uppercase text-xs"
                >
                  Reset Filter
                </button>
                <button
                  onClick={() => setIsComposerOpen(true)}
                  className="bg-emous-pink text-white font-display font-extrabold px-5 py-2.5 rounded-2xl flyer-btn uppercase text-xs"
                >
                  Drop First Confession 🚀
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {posts.map((post) => {
                const isImage = post.background?.type === 'image';
                const cardStyle: React.CSSProperties = isImage
                  ? {
                      backgroundImage: `linear-gradient(to bottom, rgba(13,13,17,0.35), rgba(13,13,17,0.78)), url(${post.background.value})`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                    }
                  : {
                      background:
                        post.background?.value || CURATED_GRADIENTS[0].value,
                    };

                const textColor = isImage
                  ? '#FFFFFF'
                  : post.background?.textColor || '#FFFFFF';

                // Active single reaction for this user on this post
                const activeUserReaction = post.myReactions?.[0] || null;
                const commentsCount =
                  post.commentsCount ?? post.comments?.length ?? 0;

                return (
                  <article
                    key={post._id}
                    style={cardStyle}
                    className="rounded-2xl sm:rounded-3xl p-4 sm:p-6 flyer-card flex flex-col justify-between min-h-[215px] sm:min-h-[250px] relative overflow-hidden group transition-transform hover:-translate-y-0.5"
                  >
                    {/* Top Row: Live News Badge OR Anonymous Handle Pill + Location */}
                    <div className="flex items-center justify-between gap-1.5 min-w-0 z-10">
                      {isLiveNewsPost(post) ? (
                        <span className="bg-black/90 text-emous-yellow text-[11px] sm:text-xs font-extrabold px-2.5 sm:px-3 py-1 rounded-full border-2 border-black inline-flex items-center gap-1 truncate max-w-[55%]">
                          <span className="truncate">
                            📰 LIVE NEWS • {post.authorHandle}
                          </span>
                        </span>
                      ) : (
                        <Link
                          href={`/ask/${post.authorHandle}`}
                          className="bg-black/85 text-white text-[11px] sm:text-xs font-extrabold px-2.5 sm:px-3 py-1 rounded-full border-2 border-black inline-flex items-center gap-1 hover:bg-emous-pink transition-colors truncate max-w-[55%]"
                        >
                          <span className="truncate">
                            🎭 @{post.authorHandle}
                          </span>
                        </Link>
                      )}

                      <div className="flex items-center gap-1 shrink-0">
                        {(post.distanceMiles !== undefined ||
                          post.location?.label) && (
                          <span className="bg-black/80 text-emous-lime text-[10px] sm:text-[11px] font-extrabold px-2 py-0.5 rounded-full border border-black">
                            📍{' '}
                            {post.distanceMiles !== undefined
                              ? `${post.distanceMiles}mi`
                              : post.location?.label}
                          </span>
                        )}
                        <span className="bg-emous-yellow text-black text-[10px] sm:text-[11px] font-extrabold px-2 py-0.5 rounded-full border-2 border-black">
                          {formatRelativeTime(post.createdAt)}
                        </span>
                      </div>
                    </div>

                    {/* Center: Wow Feature #1 Split Q&A Card OR Bold 300-Char Confession Copy */}
                    {post.qaCard?.question ? (
                      <div className="my-3.5 space-y-2 z-10">
                        <div className="bg-black/80 text-white rounded-2xl p-3 border-2 border-black">
                          <span className="inline-block bg-emous-pink text-white text-[9px] font-display font-extrabold uppercase px-2 py-0.5 rounded mb-1">
                            🤫 ANONYMOUS ASKED
                          </span>
                          <p className="font-sans font-bold text-xs sm:text-sm">
                            “{post.qaCard.question}”
                          </p>
                        </div>
                        <div className="bg-emous-lime text-black rounded-2xl p-3 border-2 border-black shadow-brutal">
                          <span className="inline-block bg-black text-emous-yellow text-[9px] font-display font-extrabold uppercase px-2 py-0.5 rounded mb-1">
                            ⚡ @{post.authorHandle} REPLIED
                          </span>
                          <p className="font-sans font-extrabold text-sm sm:text-base">
                            {post.qaCard.reply}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p
                        style={{ color: textColor }}
                        className="my-4 sm:my-5 font-sans font-extrabold text-[15px] sm:text-lg md:text-xl leading-relaxed tracking-tight break-words z-10 drop-shadow-sm"
                      >
                        “{post.content}”
                      </p>
                    )}

                    {/* Wow Feature #5: Interactive 2-Option Anonymous Hot-Take Poll */}
                    {post.poll?.optionA?.text && post.poll?.optionB?.text && (
                      <div className="mb-3 space-y-1.5 z-10 bg-black/55 p-2.5 rounded-2xl border-2 border-black">
                        {(['A', 'B'] as const).map((optKey) => {
                          const opt =
                            optKey === 'A'
                              ? post.poll!.optionA
                              : post.poll!.optionB;
                          const total = post.poll!.totalVotes || 0;
                          const pct =
                            total > 0
                              ? Math.round((opt.votes / total) * 100)
                              : 50;
                          const isVoted = post.poll!.myVote === optKey;
                          return (
                            <button
                              key={optKey}
                              onClick={() => handleVotePoll(post, optKey)}
                              className={`w-full relative overflow-hidden rounded-xl border-2 border-black px-3 py-2 text-left font-sans font-extrabold text-xs flex items-center justify-between transition-transform active:scale-98 ${
                                isVoted
                                  ? 'bg-emous-yellow text-black'
                                  : 'bg-white/95 text-black hover:bg-emous-lime'
                              }`}
                            >
                              <div
                                style={{ width: `${pct}%` }}
                                className={`absolute inset-y-0 left-0 opacity-25 pointer-events-none ${
                                  isVoted ? 'bg-emous-pink' : 'bg-black'
                                }`}
                              />
                              <span className="relative z-10 truncate pr-2">
                                {isVoted ? '⚡ ' : ''}
                                {opt.text}
                              </span>
                              <span className="relative z-10 text-[11px] font-display shrink-0">
                                {pct}% ({opt.votes})
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Exclusive Single Reaction Row (1 User = Max 1 Reaction Per Post) + Whisper Thread Count */}
                    <div className="flex items-center justify-between gap-2 flex-wrap pb-2.5 z-10">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {REACTION_TYPES.map((type) => {
                          const meta = REACTION_META[type];
                          const count = post.reactions?.[type] ?? 0;
                          const isSelected = activeUserReaction === type;
                          return (
                            <button
                              key={type}
                              onClick={() => handleSingleReaction(post, type)}
                              title={`React with ${meta.label} (1 reaction allowed per post)`}
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold border-2 border-black shadow-brutal transition-transform active:scale-95 ${
                                isSelected
                                  ? 'bg-emous-yellow text-black scale-105'
                                  : 'bg-black/80 text-white hover:bg-black'
                              }`}
                            >
                              <span>{meta.emoji}</span>
                              <span>{count}</span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Wow Feature #2: Anonymous Whisper Thread Trigger */}
                      <button
                        onClick={() => setActiveCommentPost(post)}
                        className="bg-black/85 hover:bg-emous-lime hover:text-black text-emous-lime text-[11px] font-extrabold px-2.5 py-1 rounded-full border-2 border-black shadow-brutal inline-flex items-center gap-1 transition-colors"
                      >
                        <span>💬 {commentsCount}</span>
                        <span className="hidden sm:inline">Whispers</span>
                      </button>
                    </div>

                    {/* Bottom Row: Icon-Only Action Pills that reveal labels on hover */}
                    <div className="flex items-center justify-between gap-2 pt-1 z-10">
                      <button
                        onClick={() => {
                          setSelectedTag(post.tag);
                          setSelectedPhrase('');
                        }}
                        style={{
                          backgroundColor:
                            post.background?.badgeBg || '#CCFF00',
                          color: post.background?.badgeText || '#0D0D11',
                        }}
                        className="card-action-pill"
                        aria-label={`Filter by ${post.tag}`}
                      >
                        <Hash className="w-4 h-4 shrink-0 stroke-[2.8]" />
                        <span className="card-action-label">
                          {post.tag.replace(/^#/, '')}
                        </span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setActiveSharePost(post)}
                          className="card-action-pill bg-emous-yellow text-black hover:bg-emous-lime"
                          aria-label="Share Post"
                        >
                          <Share2 className="w-4 h-4 shrink-0 stroke-[2.5]" />
                          <span className="card-action-label">Share</span>
                        </button>

                        <Link
                          href={`/ask/${post.authorHandle}`}
                          className="card-action-pill bg-white text-black hover:bg-emous-lime"
                          aria-label="Ask Secret"
                        >
                          <MessageCircle className="w-4 h-4 shrink-0 stroke-[2.5]" />
                          <span className="card-action-label">Ask Secret</span>
                        </Link>

                        <button
                          onClick={() => handleFlagPost(post._id)}
                          aria-label="Report post (Auto-hides at 3 flags)"
                          className={`card-action-pill transition-colors ${
                            post.isFlaggedByMe
                              ? 'bg-emous-pink text-white'
                              : 'bg-black/85 text-white hover:bg-red-600'
                          }`}
                        >
                          <Flag className="w-4 h-4 shrink-0 text-emous-pink fill-current" />
                          <span className="card-action-label">
                            {post.flagsCount > 0
                              ? `Report (${post.flagsCount}/3)`
                              : 'Report'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </main>
      )}

      {/* =====================================================================
          NEW TAB: TWITTER (X) STYLE 📈 TRENDING LIST WITH EMOUS NEON BRAND PALETTE
         ===================================================================== */}
      {activeScreen === 'trending' && (
        <main className="max-w-2xl mx-auto px-3 sm:px-4 pt-4 sm:pt-6">
          <div className="bg-emous-surface rounded-2xl sm:rounded-3xl flyer-card overflow-hidden border-3 border-black">
            {/* Emous Streetwear Brand Header on Twitter (X) Layout */}
            <div className="bg-emous-lime text-black px-4 sm:px-5 py-3.5 border-b-3 border-black flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <span className="inline-block bg-black text-emous-yellow font-display font-extrabold text-[9px] uppercase px-2 py-0.5 rounded-full mb-0.5">
                  🔥 EMOUS PULSE
                </span>
                <h1 className="font-display font-extrabold text-lg sm:text-xl text-black leading-tight">
                  Trends for you
                </h1>
              </div>

              <div className="inline-flex bg-black p-1 rounded-xl border-2 border-black self-start sm:self-auto">
                {(
                  [
                    { id: '24h', label: '24h' },
                    { id: '7d', label: '7d' },
                    { id: 'all', label: 'All Time' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setTrendingPeriod(p.id)}
                    className={`px-3 py-1 rounded-lg font-display font-extrabold text-[11px] transition-colors ${
                      trendingPeriod === p.id
                        ? 'bg-emous-pink text-white'
                        : 'text-neutral-300 hover:text-emous-yellow'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Twitter (X) Style Clean Vertical Trend Rows (1 Keyword per row, no box around keyword, Emous neon accents) */}
            <div className="divide-y-2 divide-black">
              {(trendingPhrases.length > 0
                ? trendingPhrases
                : trendingTags.map((t) => ({
                    phrase: t.tag,
                    category: `${t.tag.replace(/^#/, '')} • Topic`,
                    count: t.count,
                    score: t.score,
                  }))
              ).map((item, idx) => {
                const categoryName = (item.category || '#Confessions').replace(
                  /^#/,
                  ''
                );
                const keywordDisplay = item.phrase.startsWith('#')
                  ? item.phrase
                  : item.phrase.charAt(0).toUpperCase() + item.phrase.slice(1);
                const rankAccent =
                  idx === 0
                    ? 'text-emous-pink'
                    : idx === 1
                    ? 'text-emous-lime'
                    : idx === 2
                    ? 'text-emous-yellow'
                    : 'text-neutral-400';

                return (
                  <button
                    key={`${item.phrase}-${idx}`}
                    onClick={() => {
                      if (item.phrase.startsWith('#')) {
                        setSelectedTag(item.phrase);
                        setSelectedPhrase('');
                      } else {
                        setSelectedTag('All');
                        setSelectedPhrase(item.phrase.toLowerCase());
                      }
                      setActiveScreen('feed');
                    }}
                    className="w-full text-left px-4 sm:px-5 py-3.5 hover:bg-black/60 transition-colors flex items-start justify-between gap-3 group"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-[11px] sm:text-xs font-extrabold flex items-center gap-1.5">
                        <span className={rankAccent}>#{idx + 1}</span>
                        <span className="text-neutral-500">·</span>
                        <span className="text-emous-yellow uppercase tracking-wider">
                          {categoryName}
                        </span>
                        <span className="text-neutral-500">·</span>
                        <span className="text-emous-lime">Trending</span>
                      </p>
                      <p className="font-display font-extrabold text-base sm:text-lg text-white group-hover:text-emous-pink transition-colors truncate">
                        {keywordDisplay}
                      </p>
                      <p className="text-[11px] sm:text-xs text-neutral-300 font-bold">
                        <span className="text-emous-lime font-extrabold">
                          {item.count}
                        </span>{' '}
                        {item.count === 1 ? 'confession' : 'confessions'}
                      </p>
                    </div>

                    <span className="text-emous-pink group-hover:text-emous-lime text-sm font-extrabold px-1.5 py-0.5">
                      •••
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </main>
      )}

      {/* =====================================================================
          SCREEN 4: 🎮 PLAY & WIN ₦1,000 TRIVIA ARENA
         ===================================================================== */}
      {activeScreen === 'game' && (
        <main className="max-w-4xl mx-auto px-3 sm:px-4 pt-4 sm:pt-6 space-y-5">
          <div className="bg-emous-lime text-black rounded-2xl sm:rounded-3xl p-4 sm:p-5 flyer-card space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = testerTapCount + 1;
                  setTesterTapCount(next);
                  if (next >= 5) setShowHiddenTesterInput(true);
                }}
                className="inline-flex items-center gap-1.5 bg-black text-emous-yellow text-[10px] sm:text-xs font-display font-extrabold px-2.5 py-0.5 rounded-full uppercase cursor-default"
              >
                <Gamepad2 className="w-3.5 h-3.5" />
                <span>HARDCORE TRIVIA • 10S / QUESTION</span>
              </button>
              <span className="bg-black text-emous-lime text-[10px] sm:text-xs font-display font-extrabold px-3 py-1 rounded-full">
                {isTesterUnlocked
                  ? '♾️ UNLIMITED TESTER MODE'
                  : `${playsRemaining}/${GAME_MAX_PLAYS_PER_DAY} PLAYS LEFT TODAY`}
              </span>
            </div>
            <h2 className="font-display font-extrabold text-xl sm:text-2xl">
              🎮 Win ₦1,000 Per Victory
            </h2>
            <p className="text-xs sm:text-sm font-bold opacity-85">
              5 difficult questions • Options A–D • Max 2 plays/day per phone IP.
            </p>
            {showHiddenTesterInput && !isTesterUnlocked && !activeMatch && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="password"
                  value={testerInput}
                  onChange={(e) => setTesterInput(e.target.value)}
                  placeholder="Enter passcode"
                  className="bg-black/90 text-white text-[11px] font-bold px-3 py-1.5 rounded-xl border border-black/30 w-52"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!testerInput.trim()) return;
                    const k = testerInput.trim();
                    setTesterKey(k);
                    if (typeof window !== 'undefined') {
                      sessionStorage.setItem('emous_tester_key', k);
                    }
                    const ok = await loadWebGameStatus(k);
                    setShowHiddenTesterInput(false);
                    showToast(
                      ok
                        ? '♾️ Unlimited Tester Mode Unlocked!'
                        : '❌ Invalid tester passcode.'
                    );
                  }}
                  className="bg-black text-emous-yellow font-display font-extrabold text-[11px] px-3 py-1.5 rounded-xl uppercase"
                >
                  Unlock
                </button>
              </div>
            )}
          </div>

          {activeMatch ? (
            <div className="bg-emous-surface rounded-3xl p-5 flyer-card border-2 border-emous-lime space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display font-extrabold text-xs text-emous-lime uppercase">
                  Question {qIndex + 1} / {activeMatch.questions.length}
                </span>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-3 py-1 rounded-full border-2 border-black font-display font-extrabold text-xs ${
                      qTimer <= 3
                        ? 'bg-emous-pink text-white animate-pulse'
                        : 'bg-emous-yellow text-black'
                    }`}
                  >
                    ⏱ {qTimer}s
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setGameMusicEnabled((prev) => {
                        const next = !prev;
                        if (typeof window !== 'undefined') {
                          localStorage.setItem('emous_game_music_v1', String(next));
                        }
                        return next;
                      });
                    }}
                    className="bg-black text-emous-lime font-display font-extrabold text-[11px] px-2.5 py-1 rounded-full border border-white/20 uppercase"
                  >
                    {gameMusicEnabled ? '🎵 Music ON' : '🔇 Music OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmQuitGame(true)}
                    className="bg-black text-neutral-300 hover:text-emous-pink font-display font-extrabold text-[11px] px-3 py-1 rounded-full border border-white/20 uppercase"
                  >
                    Quit Game
                  </button>
                </div>
              </div>

              {activeMatch.mode === 'vs_player' && (
                <div className="bg-black/80 rounded-xl px-3 py-2 border border-emous-yellow/40 text-xs font-bold text-emous-yellow">
                  ⚔️ 1v1 Room Code: <span className="text-white">{activeMatch.inviteCode}</span> — Finish your 5 questions; any opponent can join via Lobby or Code!
                </div>
              )}

              {confirmQuitGame && (
                <div className="bg-emous-pink/20 border-2 border-emous-pink rounded-2xl p-3 space-y-2">
                  <p className="text-xs font-extrabold text-white">
                    Are you sure you want to quit? (Timer stays running &amp; forfeiting still uses 1 daily play.)
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleConfirmQuitWebGame}
                      className="bg-emous-pink text-white font-display font-extrabold text-xs px-3 py-1.5 rounded-xl uppercase"
                    >
                      Yes, Quit &amp; Forfeit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmQuitGame(false)}
                      className="bg-black text-emous-lime font-display font-extrabold text-xs px-3 py-1.5 rounded-xl uppercase"
                    >
                      Keep Playing
                    </button>
                  </div>
                </div>
              )}

              <p className="text-xs font-display font-extrabold uppercase text-emous-pink">
                {activeMatch.questions[qIndex]?.topic}
              </p>
              <h3 className="font-display font-extrabold text-lg sm:text-xl text-white leading-snug">
                {activeMatch.questions[qIndex]?.prompt}
              </h3>

              <div className="space-y-2.5">
                {activeMatch.questions[qIndex]?.options.map((opt, idx) => {
                  const letter = ['A', 'B', 'C', 'D'][idx];
                  return (
                    <button
                      key={letter}
                      onClick={() => handleSelectWebAnswer(idx)}
                      className="w-full text-left bg-black/80 hover:bg-black border-2 border-white/15 hover:border-emous-lime rounded-2xl p-3.5 flex items-center gap-3 transition-all"
                    >
                      <span className="w-8 h-8 rounded-full bg-emous-yellow text-black font-display font-extrabold text-xs flex items-center justify-center shrink-0">
                        {letter}
                      </span>
                      <span className="font-bold text-sm text-white">{opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <>
              {pendingInviteMatch && (
                <div className="bg-emous-surface rounded-3xl p-5 flyer-card border-2 border-emous-yellow space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h3 className="font-display font-extrabold text-base sm:text-lg text-emous-yellow">
                      ⚔️ 1v1 Challenge Code Ready!
                    </h3>
                    <span className="bg-emous-pink text-white font-display font-extrabold text-xs px-3 py-1 rounded-full border border-black">
                      {pendingInviteMatch.inviteCode}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-300 font-bold">
                    Share this code with your challenger first—your 10-second timer won’t start until you click Start below.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(pendingInviteMatch.inviteCode);
                        showToast(`Copied ${pendingInviteMatch.inviteCode}`);
                      }}
                      className="bg-white text-black font-display font-extrabold text-xs py-2.5 rounded-xl flyer-btn uppercase"
                    >
                      📋 Copy Code
                    </button>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(
                        `⚔️ I challenge you on emous ₦1,000 Trivia (${pendingInviteMatch.topic})!\nGo to https://emous.vercel.app → Play → Join with code: ${pendingInviteMatch.inviteCode}`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-emous-lime text-black font-display font-extrabold text-xs py-2.5 rounded-xl flyer-btn text-center uppercase"
                    >
                      💬 Share on WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveMatch(pendingInviteMatch);
                        setPendingInviteMatch(null);
                        setGameAnswers([]);
                        setQIndex(0);
                        setQTimer(GAME_SECONDS_PER_QUESTION);
                        quizStartMsRef.current = Date.now();
                        questionStartMsRef.current = Date.now();
                      }}
                      className="bg-emous-pink text-white font-display font-extrabold text-xs py-2.5 rounded-xl flyer-btn uppercase"
                    >
                      🚀 Start My 5 Questions
                    </button>
                  </div>
                </div>
              )}

              {gameResult && (
                <div
                  className={`bg-emous-surface rounded-3xl p-5 flyer-card border-2 space-y-3 ${
                    gameResult.wonPrize ? 'border-emous-lime' : 'border-emous-pink'
                  }`}
                >
                  <h3 className="font-display font-extrabold text-lg text-emous-yellow">
                    {gameResult.wonPrize
                      ? '🏆 WINNER — ₦1,000 UNLOCKED!'
                      : gameResult.waitingForOpponent
                      ? '⏳ 1v1 SCORE SUBMITTED'
                      : 'GAME OVER'}
                  </h3>
                  <p className="text-xs font-extrabold text-emous-lime">
                    Score: {gameResult.score}/{gameResult.totalQuestions} • Time:{' '}
                    {(gameResult.totalTimeMs / 1000).toFixed(1)}s
                  </p>
                  <p className="text-sm font-bold text-white">
                    {gameResult.outcomeMessage}
                  </p>

                  {gameResult.waitingForOpponent && (
                    <button
                      onClick={handleCheckWebOpponent}
                      className="bg-emous-yellow text-black font-display font-extrabold text-xs px-4 py-2.5 rounded-xl flyer-btn uppercase"
                    >
                      🔄 Check Opponent Result ({gameResult.inviteCode})
                    </button>
                  )}

                  {gameResult.wonPrize && gameResult.winningCode && (
                    <div className="bg-black/85 rounded-2xl p-4 border-2 border-emous-lime space-y-2.5">
                      <p className="text-[11px] font-display font-extrabold text-emous-yellow uppercase">
                        Exact Admin Verification Code:
                      </p>
                      <button
                        onClick={async () => {
                          await navigator.clipboard.writeText(gameResult.winningCode!);
                          showToast(`Copied ${gameResult.winningCode}`);
                        }}
                        className="w-full bg-emous-pink text-white font-display font-extrabold text-sm py-2.5 rounded-xl flyer-btn"
                      >
                        {gameResult.winningCode} (CLICK TO COPY)
                      </button>
                      <p className="text-xs text-neutral-300 font-bold">
                        Send this exact code + your bank account number to Admin for your ₦1,000 transfer:
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <a
                          href={`https://wa.me/${GAME_ADMIN_WHATSAPP.replace(/\D/g, '')}?text=${encodeURIComponent(
                            `Hi Admin! I won ₦1,000 on emous Trivia.\nHandle: @${currentHandle}\nWinning Code: ${gameResult.winningCode}\nScore: ${gameResult.score}/5 in ${(gameResult.totalTimeMs / 1000).toFixed(1)}s\nBank Account:`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="bg-emous-lime text-black font-display font-extrabold text-xs py-2.5 rounded-xl flyer-btn text-center uppercase"
                        >
                          💬 WhatsApp Admin ({GAME_ADMIN_WHATSAPP})
                        </a>
                        <a
                          href={`mailto:${GAME_ADMIN_EMAIL}?subject=${encodeURIComponent(
                            `emous ₦1,000 Winner Claim - ${gameResult.winningCode}`
                          )}&body=${encodeURIComponent(
                            `Handle: @${currentHandle}\nWinning Code: ${gameResult.winningCode}\nScore: ${gameResult.score}/5\nBank Name:\nAccount Number:\nAccount Name:`
                          )}`}
                          className="bg-white text-black font-display font-extrabold text-xs py-2.5 rounded-xl flyer-btn text-center uppercase"
                        >
                          ✉️ Email Admin ({GAME_ADMIN_EMAIL})
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Styled 2-Column Neo-Brutalist Dropdowns: Game Category & Theme Song */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 relative z-20">
                {/* Category Dropdown */}
                <div className="relative">
                  <div
                    className={`bg-emous-surface rounded-2xl p-3 border-2 transition-all duration-200 ${
                      openGameDropdown === 'topic'
                        ? 'border-emous-lime shadow-[0_0_18px_rgba(204,255,0,0.35)] -translate-y-0.5'
                        : 'border-black hover:border-emous-lime/60'
                    }`}
                  >
                    <span className="block font-display font-extrabold text-[10px] text-emous-lime uppercase tracking-wider mb-1">
                      🎯 Game Category
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        triggerDeviceVibration(15);
                        setOpenGameDropdown((prev) =>
                          prev === 'topic' ? null : 'topic'
                        );
                      }}
                      className="w-full bg-black text-white font-display font-extrabold text-xs px-3.5 py-2.5 rounded-xl border-2 border-white/15 flex items-center justify-between gap-2 hover:border-emous-lime transition-colors"
                    >
                      <span className="truncate">{gameTopic}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-emous-lime shrink-0 transition-transform duration-200 ${
                          openGameDropdown === 'topic' ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </div>

                  {openGameDropdown === 'topic' && (
                    <div className="absolute left-0 right-0 mt-2 bg-[#121218] border-2 border-emous-lime rounded-2xl p-1.5 shadow-[6px_6px_0_#000] z-40 max-h-64 overflow-y-auto space-y-1 animate-in fade-in zoom-in-95 duration-150">
                      {GAME_TOPICS.map((t) => {
                        const active = gameTopic === t;
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => {
                              triggerDeviceVibration(20);
                              setGameTopic(t);
                              setOpenGameDropdown(null);
                            }}
                            className={`w-full text-left px-3 py-2 rounded-xl font-display font-extrabold text-xs flex items-center justify-between transition-all ${
                              active
                                ? 'bg-emous-lime text-black translate-x-0.5'
                                : 'text-neutral-200 hover:bg-white/10 hover:text-white'
                            }`}
                          >
                            <span>{t}</span>
                            {active && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Theme Song Dropdown */}
                <div className="relative">
                  <div
                    className={`bg-emous-surface rounded-2xl p-3 border-2 transition-all duration-200 ${
                      openGameDropdown === 'song'
                        ? 'border-emous-yellow shadow-[0_0_18px_rgba(255,230,0,0.35)] -translate-y-0.5'
                        : 'border-black hover:border-emous-yellow/60'
                    }`}
                  >
                    <span className="block font-display font-extrabold text-[10px] text-emous-yellow uppercase tracking-wider mb-1">
                      🎵 Theme Song
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        triggerDeviceVibration(15);
                        setOpenGameDropdown((prev) =>
                          prev === 'song' ? null : 'song'
                        );
                      }}
                      className="w-full bg-black text-white font-display font-extrabold text-xs px-3.5 py-2.5 rounded-xl border-2 border-white/15 flex items-center justify-between gap-2 hover:border-emous-yellow transition-colors"
                    >
                      <span className="truncate">
                        {gameMusicEnabled
                          ? GAME_THEME_SONGS.find((s) => s.id === gameThemeSong)?.label ||
                            '🔥 Afro-Bounce'
                          : '🔇 Muted (No Music)'}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-emous-yellow shrink-0 transition-transform duration-200 ${
                          openGameDropdown === 'song' ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </div>

                  {openGameDropdown === 'song' && (
                    <div className="absolute left-0 right-0 mt-2 bg-[#121218] border-2 border-emous-yellow rounded-2xl p-1.5 shadow-[6px_6px_0_#000] z-40 space-y-1 animate-in fade-in zoom-in-95 duration-150">
                      {GAME_THEME_SONGS.map((song) => {
                        const active = gameMusicEnabled && gameThemeSong === song.id;
                        return (
                          <button
                            key={song.id}
                            type="button"
                            onClick={() => {
                              triggerDeviceVibration(20);
                              setGameThemeSong(song.id);
                              setGameMusicEnabled(true);
                              if (typeof window !== 'undefined') {
                                localStorage.setItem('emous_game_theme_v1', song.id);
                                localStorage.setItem('emous_game_music_v1', 'true');
                              }
                              previewThemeSongRiff(song.id);
                              setOpenGameDropdown(null);
                            }}
                            className={`w-full text-left px-3 py-2 rounded-xl font-display font-extrabold text-xs flex items-center justify-between transition-all ${
                              active
                                ? 'bg-emous-pink text-white translate-x-0.5'
                                : 'text-neutral-200 hover:bg-white/10 hover:text-white'
                            }`}
                          >
                            <span>{song.label}</span>
                            {active && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => {
                          triggerDeviceVibration(15);
                          setGameMusicEnabled(false);
                          if (typeof window !== 'undefined') {
                            localStorage.setItem('emous_game_music_v1', 'false');
                          }
                          setOpenGameDropdown(null);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-xl font-display font-extrabold text-xs flex items-center justify-between transition-all ${
                          !gameMusicEnabled
                            ? 'bg-emous-yellow text-black translate-x-0.5'
                            : 'text-neutral-300 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <span>🔇 Muted (No Music)</span>
                        {!gameMusicEnabled && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* 2 Game Modes */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-emous-surface rounded-3xl p-5 flyer-card border-2 border-black space-y-3">
                  <h3 className="font-display font-extrabold text-base text-emous-yellow">
                    🤖 Vs System (Hardest)
                  </h3>
                  <p className="text-xs text-neutral-300 font-bold">
                    Answer all 5/5 difficult questions correctly (10s each) to win ₦1,000.
                  </p>
                  <button
                    disabled={loadingGame || (!isTesterUnlocked && playsRemaining <= 0)}
                    onClick={() => handleStartWebGame('vs_system', 'create')}
                    className="w-full bg-emous-pink text-white font-display font-extrabold text-xs py-3 rounded-xl flyer-btn uppercase disabled:opacity-50"
                  >
                    {!isTesterUnlocked && playsRemaining <= 0
                      ? 'Daily Limit Reached (2/2)'
                      : 'Start Vs System 🚀'}
                  </button>
                </div>

                <div className="bg-emous-surface rounded-3xl p-5 flyer-card border-2 border-black space-y-3">
                  <h3 className="font-display font-extrabold text-base text-emous-yellow">
                    ⚔️ 1v1 Vs Another User
                  </h3>
                  <p className="text-xs text-neutral-300 font-bold">
                    Beat opponent’s score (or faster time on tie) AND score ≥60% (3/5+) to win ₦1,000.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      disabled={loadingGame || (!isTesterUnlocked && playsRemaining <= 0)}
                      onClick={() => handleStartWebGame('vs_player', 'automatch')}
                      className="bg-emous-lime text-black font-display font-extrabold text-xs py-2.5 rounded-xl flyer-btn uppercase disabled:opacity-50"
                    >
                      ⚡ Auto-Match
                    </button>
                    <button
                      disabled={loadingGame || (!isTesterUnlocked && playsRemaining <= 0)}
                      onClick={() => handleStartWebGame('vs_player', 'create')}
                      className="bg-emous-yellow text-black font-display font-extrabold text-xs py-2.5 rounded-xl flyer-btn uppercase disabled:opacity-50"
                    >
                      🔗 Invite Code
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <input
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value)}
                      placeholder="Enter code (e.g. PLAY-7K9P)"
                      className="flex-1 bg-black/80 text-white text-xs font-bold px-3 py-2 rounded-xl border border-white/15 uppercase"
                    />
                    <button
                      disabled={
                        loadingGame ||
                        (!isTesterUnlocked && playsRemaining <= 0) ||
                        !joinCodeInput.trim()
                      }
                      onClick={() =>
                        handleStartWebGame('vs_player', 'join', joinCodeInput.trim())
                      }
                      className="bg-emous-pink text-white font-display font-extrabold text-xs px-4 py-2 rounded-xl flyer-btn uppercase disabled:opacity-50"
                    >
                      Join
                    </button>
                  </div>

                  {openLobby.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <p className="text-[11px] font-display font-extrabold text-emous-lime uppercase">
                        Open 1v1 Lobby ({openLobby.length} Waiting):
                      </p>
                      {openLobby.map((m) => (
                        <button
                          key={m.matchId}
                          disabled={playsRemaining <= 0}
                          onClick={() =>
                            handleStartWebGame('vs_player', 'join', m.inviteCode)
                          }
                          className="w-full bg-black/80 hover:bg-black border border-white/15 rounded-xl px-3 py-2 flex items-center justify-between text-xs font-bold"
                        >
                          <span className="text-white">
                            ⚔️ @{m.hostHandle} • {m.topic}
                          </span>
                          <span className="bg-emous-yellow text-black px-2 py-0.5 rounded-full text-[10px] font-extrabold">
                            CHALLENGE
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Ranked Leaderboard */}
              <div className="bg-emous-surface rounded-3xl p-5 flyer-card border-2 border-black space-y-3">
                <h3 className="font-display font-extrabold text-base text-emous-lime flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-emous-yellow" />
                  <span>Ranked Leaderboard (Score &amp; Fastest Time)</span>
                </h3>
                {leaderboard.length === 0 ? (
                  <p className="text-xs text-neutral-400">
                    No rounds completed yet. Be #1 on the board!
                  </p>
                ) : (
                  <div className="space-y-2">
                    {leaderboard.map((row) => (
                      <div
                        key={`${row.rank}-${row.createdAt}-${row.handle}`}
                        className="bg-black/80 rounded-xl px-3.5 py-2.5 border border-white/10 flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-display font-extrabold text-emous-yellow w-6">
                            #{row.rank}
                          </span>
                          <div>
                            <p className="font-extrabold text-white">
                              @{row.handle} {row.wonPrize ? '🏆' : ''}
                            </p>
                            <p className="text-[11px] text-neutral-400">
                              {row.topic} • {row.mode === 'vs_system' ? 'Vs System' : '1v1'}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-display font-extrabold text-emous-lime">
                            {row.score}/{row.totalQuestions}
                          </p>
                          <p className="text-[11px] text-emous-pink font-bold">
                            {(row.totalTimeMs / 1000).toFixed(1)}s
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </main>
      )}

      {/* =====================================================================
          SCREEN 2: "GET YOUR LINK" INBOX DASHBOARD (with 30d Countdown & Hints)
         ===================================================================== */}
      {activeScreen === 'inbox' && (
        <main className="max-w-4xl mx-auto px-3 sm:px-4 pt-4 sm:pt-6 space-y-5">
          <div className="bg-emous-lime text-black rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 flyer-card">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-2.5">
              <div className="space-y-1.5 w-full">
                <div className="inline-flex items-center gap-1.5 bg-black text-emous-yellow text-[10px] sm:text-xs font-display font-extrabold px-2.5 py-0.5 rounded-full uppercase">
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span>30-DAY AUTO-BURN SECRET INBOX</span>
                </div>
                <h1 className="font-display font-extrabold text-sm sm:text-base md:text-lg leading-snug whitespace-normal break-words">
                  {BRAND.inboxHook}
                </h1>
              </div>

              <button
                onClick={() => setDemoGoldenWizardMode((prev) => !prev)}
                className="bg-white text-black text-[11px] font-extrabold px-3 py-1.5 rounded-xl border-2 border-black shadow-brutal self-start md:self-center shrink-0"
              >
                {demoGoldenWizardMode
                  ? '👤 Switch to My Handle'
                  : '🧙‍♂️ Preview @GoldenWizard Demo Inbox'}
              </button>
            </div>

            {/* White Inbox Link Box: No "LINK" badge — URL on top + 3 single-row bold-icon action buttons */}
            <div className="mt-3 bg-white rounded-xl p-2.5 sm:p-3.5 border-2 border-black shadow-brutal space-y-2.5">
              <div className="px-1 text-center sm:text-left">
                <span className="font-display font-extrabold text-sm sm:text-lg text-black break-all">
                  {BRAND.domain}/{currentHandle}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5 w-full">
                <button
                  onClick={handleCopyInboxLink}
                  className="min-w-0 w-full bg-emous-pink text-white font-display font-extrabold text-[11px] sm:text-xs px-1 sm:px-3 py-2 sm:py-2.5 rounded-xl flyer-btn uppercase flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-4 h-4 shrink-0 stroke-[3]" />
                      <span className="truncate max-w-full">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 shrink-0 stroke-[2.75]" />
                      <span className="truncate max-w-full">Copy</span>
                    </>
                  )}
                </button>

                <a
                  href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                    buildInboxShareUrl(currentHandle)
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-w-0 w-full bg-black text-emous-lime font-display font-extrabold text-[11px] sm:text-xs px-1 sm:px-3 py-2 sm:py-2.5 rounded-xl flyer-btn uppercase flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5"
                >
                  <MessageCircle className="w-4 h-4 shrink-0 stroke-[2.75] fill-current" />
                  <span className="truncate max-w-full">WhatsApp</span>
                </a>

                <Link
                  href={`/${currentHandle}`}
                  className="min-w-0 w-full bg-emous-yellow text-black font-display font-extrabold text-[11px] sm:text-xs px-1 sm:px-3 py-2 sm:py-2.5 rounded-xl flyer-btn uppercase flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5"
                >
                  <ExternalLink className="w-4 h-4 shrink-0 stroke-[2.75]" />
                  <span className="truncate max-w-full">Open</span>
                </Link>
              </div>
            </div>

            {/* Option A: My Saved Handles Switcher — Never lose messages from an old shared handle! */}
            {!demoGoldenWizardMode && handleHistory.length > 1 && (
              <div className="mt-2.5 bg-black/90 text-white rounded-xl p-2.5 border-2 border-black flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-display font-extrabold uppercase text-emous-yellow">
                    🎭 My Saved Handles (All sync to your Inbox):
                  </span>
                  {handleHistory.map((h) => {
                    const isActive =
                      h.toLowerCase() === currentHandle.toLowerCase();
                    return (
                      <button
                        key={h}
                        type="button"
                        onClick={async () => {
                          if (isActive) return;
                          const switched = await switchToSavedHandle(h);
                          setIdentity(switched);
                          if (switched.handleHistory?.length) {
                            setHandleHistory(switched.handleHistory);
                          }
                          showToast(`🎭 Switched back to @${switched.handle}`);
                        }}
                        className={`text-[11px] font-display font-extrabold px-2.5 py-0.5 rounded-full border border-black transition-all ${
                          isActive
                            ? 'bg-emous-lime text-black'
                            : 'bg-emous-surface text-neutral-300 hover:text-white hover:border-emous-yellow'
                        }`}
                      >
                        @{h} {isActive ? '• Active' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* WhatsApp Group Admin ₦2,000 Loyalty Host Session Card */}
          {!demoGoldenWizardMode && (
            <div className="bg-emous-surface rounded-2xl sm:rounded-3xl p-4 sm:p-5 flyer-card border-2 border-black space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="bg-emous-yellow text-black font-display font-extrabold text-[10px] sm:text-xs px-2.5 py-1 rounded-full border-2 border-black uppercase inline-flex items-center gap-1">
                    <Gift className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>WhatsApp Admin Reward: ₦2,000</span>
                  </span>
                  <Link
                    href="/terms"
                    className="text-[10px] font-display font-extrabold underline text-neutral-300 hover:text-emous-lime px-1.5 py-0.5"
                  >
                    T&amp;C
                  </Link>
                </div>
                {hostSession && (
                  <button
                    type="button"
                    onClick={() => loadHostSession(false)}
                    className="text-[11px] font-bold text-emous-lime hover:underline inline-flex items-center gap-1"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${isLoadingSession ? 'animate-spin' : ''}`}
                    />
                    <span>Sync Count</span>
                  </button>
                )}
              </div>

              <p className="text-xs text-neutral-300 leading-relaxed">
                Earn <strong className="text-emous-yellow">₦2,000</strong> when your
                link receives{' '}
                <strong className="text-emous-lime">
                  30+ unique complete-sentence messages
                </strong>{' '}
                from different physical devices &amp; locations within a{' '}
                <strong className="text-white">3-hour interval</strong>{' '}
                (timer starts on your 1st message; same location or different
                browsers on one phone count as 1; resets to 0 after 3h if
                incomplete).{' '}
                <Link
                  href="/terms"
                  className="underline text-emous-yellow hover:text-emous-lime font-bold"
                >
                  Read T&amp;C
                </Link>
              </p>

              {hostSession && (
                <div className="bg-black/80 rounded-2xl p-3.5 border border-white/15 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
                    <span className="text-white">
                      Session{' '}
                      <span className="text-emous-yellow">
                        {hostSession.sessionCode}
                      </span>
                    </span>
                    <span className="text-emous-lime">
                      {hostSession.uniqueDeviceCount} /{' '}
                      {hostSession.targetDevices} Qualified Messages
                    </span>
                  </div>

                  {/* 3-Hour Countdown Timer Bar */}
                  {hostSession.status === 'active' && (
                    <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-bold bg-black/90 px-3 py-1.5 rounded-xl border border-emous-pink/40">
                      <span className="text-emous-pink inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>3-Hour Window:</span>
                      </span>
                      <span className="font-display font-extrabold text-emous-yellow">
                        {sessionCountdown}
                      </span>
                    </div>
                  )}

                  <div className="h-3 bg-neutral-900 rounded-full overflow-hidden border border-white/15">
                    <div
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            (hostSession.uniqueDeviceCount /
                              hostSession.targetDevices) *
                              100
                          )
                        )}%`,
                      }}
                      className="h-full bg-emous-pink transition-all duration-300"
                    />
                  </div>

                  {/* Quick Script Picker + Share to Group */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      {WHATSAPP_GAME_SCRIPTS.map((sc, idx) => (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => setSelectedScriptIdx(idx)}
                          className={`text-[10px] font-display font-extrabold px-2.5 py-1 rounded-full border border-black ${
                            selectedScriptIdx === idx
                              ? 'bg-emous-yellow text-black'
                              : 'bg-emous-surface text-neutral-300'
                          }`}
                        >
                          {sc.title}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const script =
                            WHATSAPP_GAME_SCRIPTS[selectedScriptIdx] ||
                            WHATSAPP_GAME_SCRIPTS[0];
                          const msg = script.buildText(
                            currentHandle,
                            hostSession.shareUrl
                          );
                          navigator.clipboard?.writeText(msg);
                          showToast(
                            '📋 Copied WhatsApp game prompt + tracked link!'
                          );
                        }}
                        className="bg-white text-black font-display font-extrabold text-[11px] py-2 px-3 rounded-xl border-2 border-black inline-flex items-center justify-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>Copy Group Prompt</span>
                      </button>

                      <a
                        href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                          (
                            WHATSAPP_GAME_SCRIPTS[selectedScriptIdx] ||
                            WHATSAPP_GAME_SCRIPTS[0]
                          ).buildText(currentHandle, hostSession.shareUrl)
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-emous-lime text-black font-display font-extrabold text-[11px] py-2 px-3 rounded-xl border-2 border-black inline-flex items-center justify-center gap-1"
                      >
                        <MessageCircle className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>Launch in WhatsApp</span>
                      </a>
                    </div>
                  </div>

                  {/* Admin WhatsApp Contact (Call or Chat to Show Proof & Submit Account Details) */}
                  {(hostSession.adminWhatsapp || BRAND.adminWhatsappNumber) && (
                    <div className="bg-emous-surface rounded-xl p-2.5 border border-white/15 space-y-2">
                      <p className="text-[11px] font-bold text-neutral-300">
                        📞 Completed 30/30? Chat or Call Admin on WhatsApp (
                        <span className="text-emous-yellow">
                          {hostSession.adminWhatsapp || BRAND.adminWhatsappNumber}
                        </span>
                        ) to show proof &amp; send bank details:
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <a
                          href={`https://api.whatsapp.com/send?phone=${(
                            hostSession.adminWhatsapp ||
                            BRAND.adminWhatsappNumber
                          )
                            .replace(/\D/g, '')
                            .replace(/^0/, '234')}&text=${encodeURIComponent(
                            `Hi Admin! I completed my emous session (${hostSession.sessionCode}) for @${currentHandle} with ${hostSession.uniqueDeviceCount}/${hostSession.targetDevices} messages. Here is my proof & bank details for ₦2,000 payment:`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="bg-emous-lime text-black font-display font-extrabold text-[10px] py-1.5 px-2.5 rounded-lg border border-black inline-flex items-center justify-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5 stroke-[2.5]" />
                          <span>Chat Admin Proof</span>
                        </a>
                        <a
                          href={`tel:${(
                            hostSession.adminWhatsapp ||
                            BRAND.adminWhatsappNumber
                          ).replace(/\s+/g, '')}`}
                          className="bg-black text-white font-display font-extrabold text-[10px] py-1.5 px-2.5 rounded-lg border border-white/25 inline-flex items-center justify-center gap-1"
                        >
                          <Phone className="w-3.5 h-3.5 stroke-[2.5]" />
                          <span>Call Admin</span>
                        </a>
                      </div>
                    </div>
                  )}

                  {/* Claim Button / Paid Status */}
                  {hostSession.claimStatus === 'paid' ? (
                    <div className="bg-emous-lime text-black rounded-xl px-3 py-2 text-xs font-extrabold text-center">
                      ☑️ ₦2,000 PAID!{' '}
                      {hostSession.claimReference
                        ? `(Ref: ${hostSession.claimReference})`
                        : ''}
                    </div>
                  ) : hostSession.claimStatus === 'pending' ? (
                    <div className="bg-emous-yellow text-black rounded-xl px-3 py-2 text-xs font-extrabold text-center">
                      ⏳ Claim Submitted — Chat/Call Admin WhatsApp with Proof for ₦2,000 Transfer
                    </div>
                  ) : hostSession.uniqueDeviceCount >= hostSession.targetDevices ? (
                    <button
                      type="button"
                      onClick={() => setIsClaimModalOpen(true)}
                      className="w-full bg-emous-pink text-white font-display font-extrabold text-xs sm:text-sm py-2.5 px-4 rounded-xl flyer-btn uppercase flex items-center justify-center gap-1.5 animate-pulse"
                    >
                      <Wallet className="w-4 h-4" />
                      <span>🎉 30/30 Qualified! Submit Account &amp; Claim ₦2,000</span>
                    </button>
                  ) : (
                    <p className="text-[11px] text-neutral-400 text-center">
                      Need{' '}
                      <strong className="text-white">
                        {Math.max(
                          0,
                          hostSession.targetDevices -
                            hostSession.uniqueDeviceCount
                        )}
                      </strong>{' '}
                      more unique device sentences within 3h to unlock ₦2,000
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Inbox Secret Notes Grid */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-extrabold text-lg sm:text-2xl flex items-center gap-2">
                <span>🕵️ Secret Notes for @{currentHandle}</span>
                <span className="bg-emous-yellow text-black text-xs px-2.5 py-0.5 rounded-full border-2 border-black">
                  {inboxMessages.length}
                </span>
              </h2>
              <button
                onClick={() => loadInbox(false)}
                className="text-xs font-bold text-emous-lime hover:underline inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
            </div>

            {inboxMessages.length === 0 ? (
              <div className="bg-emous-surface rounded-3xl p-8 text-center flyer-card space-y-4">
                <p className="font-display font-extrabold text-xl text-emous-yellow">
                  Your secret inbox is waiting for its first confession! 🤫
                </p>
                <p className="text-xs sm:text-sm text-neutral-300 max-w-md mx-auto">
                  Tap <strong>Open Receiver</strong> above to send yourself a
                  test anonymous message, or switch to{' '}
                  <strong>@GoldenWizard Demo Inbox</strong>.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {inboxMessages.map((msg) => {
                  const pair =
                    STORY_COLOR_PAIRS.find((t) => t.id === msg.themeId) ||
                    STORY_COLOR_PAIRS[0];
                  const showHint = Boolean(revealedHints[msg._id]);
                  return (
                    <div
                      key={msg._id}
                      className="bg-emous-surface rounded-3xl p-5 flyer-card flex flex-col justify-between gap-3.5 border-2 border-black relative"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            style={{
                              backgroundColor: msg.isRead ? '#FFE600' : '#FF1E8E',
                              color: msg.isRead ? '#0D0D11' : '#FFFFFF',
                            }}
                            className="text-[10px] font-display font-extrabold uppercase px-2.5 py-0.5 rounded-full border-2 border-black"
                          >
                            {msg.burnAfterReading
                              ? '💣 Flash Burn Note'
                              : msg.isRead
                              ? '✉️ Opened Note'
                              : '🔥 New Secret Note'}
                          </span>
                          {msg.recipientHandle &&
                            msg.recipientHandle.toLowerCase() !==
                              currentHandle.toLowerCase() && (
                              <span className="bg-black text-emous-lime text-[10px] font-display font-extrabold px-2 py-0.5 rounded-full border border-emous-lime/50">
                                → @{msg.recipientHandle}
                              </span>
                            )}
                        </div>

                        {/* Wow Feature #3: Live Ticking 30-Day Burn Countdown */}
                        <span className="bg-black text-emous-yellow text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border border-white/15 inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-emous-pink" />
                          <span>🔥 {formatBurnCountdown(msg.createdAt)}</span>
                        </span>
                      </div>

                      <div
                        style={{
                          backgroundColor: pair.topCardBg,
                          color: pair.topCardText,
                        }}
                        className="rounded-2xl p-4 border-2 border-black shadow-brutal font-sans font-extrabold text-base sm:text-lg"
                      >
                        “{msg.question}”
                      </div>

                      {/* Wow Feature #4: Anonymous Sender Hint Peek */}
                      <div>
                        {showHint ? (
                          <div className="bg-black/80 text-emous-lime text-[11px] font-bold px-3 py-1.5 rounded-xl border border-emous-lime/40 flex items-center justify-between">
                            <span>
                              🔍 Clue:{' '}
                              {msg.senderHint ||
                                '📱 Sent from Mobile Web • Night Owl'}
                            </span>
                            <button
                              onClick={() =>
                                setRevealedHints((prev) => ({
                                  ...prev,
                                  [msg._id]: false,
                                }))
                              }
                              className="text-neutral-400 text-[10px]"
                            >
                              Hide
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() =>
                              setRevealedHints((prev) => ({
                                ...prev,
                                [msg._id]: true,
                              }))
                            }
                            className="text-[11px] font-extrabold text-emous-yellow hover:underline inline-flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>🔍 Peek Anonymous Sender Clue</span>
                          </button>
                        )}
                      </div>

                      {msg.reply && (
                        <div
                          style={{
                            backgroundColor: pair.bottomCardBg,
                            color: pair.bottomCardText,
                          }}
                          className="rounded-2xl p-3 border-2 border-black text-xs sm:text-sm font-bold"
                        >
                          <span className="block text-[9px] uppercase font-extrabold opacity-75 mb-0.5">
                            Your Story Reply:
                          </span>
                          {msg.reply}
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          onClick={() => handleOpenStoryGenerator(msg)}
                          className="flex-1 bg-emous-lime text-black font-display font-extrabold text-xs py-2.5 px-3 rounded-xl flyer-btn uppercase inline-flex items-center justify-center gap-1.5"
                        >
                          <Share2 className="w-4 h-4" />
                          <span>
                            {msg.reply
                              ? 'Share 9:16 / Public Feed'
                              : 'Reply & Share 📸'}
                          </span>
                        </button>

                        <button
                          onClick={() => handleFlagInboxItem(msg._id)}
                          title="Hide / Report message"
                          className="bg-black text-neutral-300 hover:text-white hover:bg-red-600 p-2.5 rounded-xl border-2 border-black"
                        >
                          <Flag className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      )}

      {/* =====================================================================
          MODAL 1: CREATE VISUAL CARD POST + DYNAMIC NLP AUTO-CATEGORIZATION
         ===================================================================== */}
      {isComposerOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-emous-surface w-full max-w-lg rounded-3xl p-5 flyer-card space-y-4 my-auto">
            <div className="flex items-center justify-between">
              <span className="bg-emous-lime text-black font-display font-extrabold text-xs uppercase px-3 py-1 rounded-full border-2 border-black">
                NEW VISUAL CONFESSION
              </span>
              <button
                onClick={() => setIsComposerOpen(false)}
                className="bg-black text-white p-1.5 rounded-xl border-2 border-white/20"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePublishPost} className="space-y-4">
              <div
                style={
                  draftBg.type === 'image'
                    ? {
                        backgroundImage: `linear-gradient(to bottom, rgba(13,13,17,0.35), rgba(13,13,17,0.8)), url(${draftBg.value})`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                      }
                    : { background: draftBg.value }
                }
                className="rounded-3xl p-4 sm:p-5 flyer-card min-h-[200px] flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="bg-black/80 text-white text-xs font-extrabold px-3 py-1 rounded-full">
                    🎭 @{currentHandle}
                  </span>

                  <button
                    type="button"
                    onClick={handleShuffleBackground}
                    disabled={isShuffling}
                    className="bg-emous-yellow text-black font-display font-extrabold text-xs px-3 py-1 rounded-full border-2 border-black shadow-brutal inline-flex items-center gap-1 hover:bg-emous-lime"
                  >
                    <Dices className="w-4 h-4" />
                    <span>🎲 Shuffle BG</span>
                  </button>
                </div>

                <textarea
                  value={draftContent}
                  onChange={(e) =>
                    setDraftContent(e.target.value.slice(0, BRAND.maxPostLength))
                  }
                  rows={3}
                  placeholder="Type your confession (use a #hashtag or mention work, office, sex, crypto, gym, politics, religion — we auto-categorize it!)"
                  style={{
                    color:
                      draftBg.type === 'image' ? '#FFFFFF' : draftBg.textColor,
                  }}
                  className="w-full bg-transparent placeholder:text-current/65 font-sans font-extrabold text-base sm:text-xl focus:outline-none resize-none my-3"
                />

                <div className="flex items-center justify-between text-xs font-extrabold flex-wrap gap-2">
                  <span
                    style={{
                      backgroundColor: draftBg.badgeBg,
                      color: draftBg.badgeText,
                    }}
                    className="px-3 py-1 rounded-lg border-2 border-black"
                  >
                    ✨ Auto-Tag: {liveComposerClassification.primaryTag}
                  </span>
                  <span className="bg-black/75 text-white px-2.5 py-1 rounded-full">
                    {draftContent.length}/{BRAND.maxPostLength}
                  </span>
                </div>
              </div>

              {/* Dynamic Auto-Detect or Manual Override Pill Picker */}
              <div>
                <label className="block text-[11px] font-extrabold uppercase text-neutral-400 mb-1.5">
                  Category Mode (Auto-Detects from your words or pick one):
                </label>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDraftTagMode('AUTO')}
                    className={`text-xs font-display font-extrabold px-3 py-1 rounded-xl border-2 border-black ${
                      draftTagMode === 'AUTO'
                        ? 'bg-emous-lime text-black'
                        : 'bg-black text-neutral-300'
                    }`}
                  >
                    ⚡ Auto-Detect ({liveComposerClassification.primaryTag})
                  </button>
                  {POPULAR_TAGS.map((t) => (
                    <button
                      type="button"
                      key={t}
                      onClick={() => setDraftTagMode(t)}
                      className={`text-xs font-display font-extrabold px-2.5 py-1 rounded-xl border-2 border-black ${
                        draftTagMode === t
                          ? 'bg-emous-pink text-white'
                          : 'bg-black text-neutral-300'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Wow Feature #5: Optional 2-Option Poll Builder in Composer */}
              <div className="bg-black/60 rounded-2xl p-3 border-2 border-black space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase text-emous-yellow">
                    📊 Add 2-Option Hot-Take Poll (Optional)
                  </span>
                  <button
                    type="button"
                    onClick={() => setEnablePollDraft((prev) => !prev)}
                    className={`text-[10px] font-display font-extrabold px-2.5 py-1 rounded-lg border border-black uppercase ${
                      enablePollDraft
                        ? 'bg-emous-pink text-white'
                        : 'bg-emous-surface text-neutral-300'
                    }`}
                  >
                    {enablePollDraft ? '✕ Remove Poll' : '+ Attach Poll'}
                  </button>
                </div>

                {enablePollDraft && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <input
                      type="text"
                      maxLength={40}
                      value={pollOptionA}
                      onChange={(e) => setPollOptionA(e.target.value)}
                      placeholder="Option A (e.g. Quit Job 🏃)"
                      className="bg-black text-white text-xs font-bold px-3 py-2 rounded-xl border border-white/25 focus:outline-none focus:border-emous-lime"
                    />
                    <input
                      type="text"
                      maxLength={40}
                      value={pollOptionB}
                      onChange={(e) => setPollOptionB(e.target.value)}
                      placeholder="Option B (e.g. Stay for Pay 💰)"
                      className="bg-black text-white text-xs font-bold px-3 py-2 rounded-xl border border-white/25 focus:outline-none focus:border-emous-lime"
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={isPublishing || !draftContent.trim()}
                className="w-full bg-emous-lime text-black font-display font-extrabold text-base py-3.5 rounded-2xl flyer-btn uppercase disabled:opacity-50"
              >
                {isPublishing ? 'Posting...' : 'Drop Anonymous Card 🚀'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 2: WOW FEATURE #2 — ANONYMOUS WHISPER COMMENTS THREAD
         ===================================================================== */}
      {activeCommentPost && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-emous-surface w-full max-w-lg rounded-3xl p-5 flyer-card space-y-4 my-auto">
            <div className="flex items-center justify-between gap-2">
              <span className="bg-emous-yellow text-black font-display font-extrabold text-xs uppercase px-3 py-1 rounded-full border-2 border-black">
                💬 ANONYMOUS WHISPER THREAD ({activeCommentPost.tag})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const postToShare = activeCommentPost;
                    setActiveCommentPost(null);
                    setActiveSharePost(postToShare);
                  }}
                  title="Share this confession & whisper thread"
                  className="bg-emous-pink text-white text-[11px] font-display font-extrabold px-2.5 py-1.5 rounded-xl border-2 border-black inline-flex items-center gap-1"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share</span>
                </button>
                <button
                  onClick={() => setActiveCommentPost(null)}
                  className="bg-black text-white p-1.5 rounded-xl border-2 border-white/20"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="bg-black/75 rounded-2xl p-3.5 border-2 border-black">
              <p className="text-xs font-extrabold text-emous-lime mb-1">
                🎭 @{activeCommentPost.authorHandle} (OP)
              </p>
              <p className="font-sans font-bold text-sm text-white">
                “{activeCommentPost.content}”
              </p>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {(!activeCommentPost.comments ||
                activeCommentPost.comments.length === 0) && (
                <p className="text-xs text-neutral-400 text-center py-4">
                  No whisper replies yet. Drop the first anonymous reply!
                </p>
              )}
              {(activeCommentPost.comments || []).map((c) => (
                <div
                  key={c._id}
                  className="bg-black/60 rounded-xl p-3 border border-white/15 flex items-start justify-between gap-2"
                >
                  <div>
                    <span className="text-[11px] font-extrabold text-emous-yellow">
                      🎭 @{c.authorHandle}{' '}
                      {c.isOp && (
                        <span className="bg-emous-pink text-white text-[9px] px-1.5 py-0.2 rounded-full ml-1">
                          👑 OP
                        </span>
                      )}
                    </span>
                    <p className="text-xs sm:text-sm font-bold text-white mt-0.5">
                      {c.text}
                    </p>
                  </div>
                  <span className="text-[10px] text-neutral-400 font-bold shrink-0">
                    {formatRelativeTime(c.createdAt)}
                  </span>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddWhisperComment} className="flex gap-2">
              <input
                type="text"
                maxLength={180}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Whisper an anonymous reply..."
                className="flex-1 bg-black text-white rounded-xl px-3.5 py-2.5 border-2 border-white/25 text-xs sm:text-sm font-bold focus:outline-none focus:border-emous-lime"
              />
              <button
                type="submit"
                className="bg-emous-lime text-black font-display font-extrabold text-xs px-4 py-2.5 rounded-xl flyer-btn uppercase inline-flex items-center gap-1"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Reply</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 3: SHARE POST OPTIONS (COPY LINK, WHATSAPP, X/TWITTER, NATIVE SHARE, OR 9:16 PNG)
         ===================================================================== */}
      {activeSharePost && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-emous-surface w-full max-w-md rounded-3xl p-5 flyer-card space-y-4 my-auto">
            <div className="flex items-center justify-between">
              <span className="bg-emous-lime text-black font-display font-extrabold text-xs uppercase px-3 py-1 rounded-full border-2 border-black">
                🚀 SHARE CONFESSION
              </span>
              <button
                onClick={() => setActiveSharePost(null)}
                className="bg-black text-white p-1.5 rounded-xl border-2 border-white/20"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-black/75 rounded-2xl p-3.5 border-2 border-black space-y-1.5">
              <span className="text-[11px] font-extrabold text-emous-yellow">
                🎭 @{activeSharePost.authorHandle} • {activeSharePost.tag}
              </span>
              <p className="font-sans font-bold text-xs sm:text-sm text-white line-clamp-3">
                “{activeSharePost.content}”
              </p>
              <p className="text-[11px] font-bold text-emous-lime break-all pt-1 border-t border-white/15">
                🔗 {buildPostShareUrl(activeSharePost).replace(/^https:\/\//, '')}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {/* 1. Copy Clean Subject Link Only */}
              <button
                onClick={() => {
                  const urlOnly = buildPostShareUrl(activeSharePost);
                  navigator.clipboard?.writeText(urlOnly);
                  showToast(`🔗 Copied: ${urlOnly}`);
                  setActiveSharePost(null);
                }}
                className="w-full bg-emous-yellow text-black font-display font-extrabold text-xs sm:text-sm py-3 px-4 rounded-xl flyer-btn uppercase flex items-center justify-center gap-2"
              >
                <Copy className="w-4 h-4" />
                <span>Copy Link 🔗</span>
              </button>

              {/* 2. Share to Social Media Row (WhatsApp & X/Twitter) — shares the clean URL only */}
              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                    buildPostShareUrl(activeSharePost)
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setActiveSharePost(null)}
                  className="bg-emous-lime text-black font-display font-extrabold text-xs py-3 px-3 rounded-xl flyer-btn uppercase flex items-center justify-center gap-1.5 text-center"
                >
                  <span>💬 WhatsApp</span>
                </a>

                <a
                  href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(
                    buildPostShareUrl(activeSharePost)
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setActiveSharePost(null)}
                  className="bg-black text-white font-display font-extrabold text-xs py-3 px-3 rounded-xl flyer-btn uppercase flex items-center justify-center gap-1.5 text-center border-2 border-white/25"
                >
                  <span>𝕏 Share on X</span>
                </a>
              </div>

              {/* 3. Native Mobile / OS Share Sheet (Instagram, Snapchat, Telegram, Messages) */}
              {typeof navigator !== 'undefined' &&
                typeof navigator.share === 'function' && (
                  <button
                    onClick={async () => {
                      try {
                        await navigator.share({
                          url: buildPostShareUrl(activeSharePost),
                        });
                        setActiveSharePost(null);
                      } catch {}
                    }}
                    className="w-full bg-emous-pink text-white font-display font-extrabold text-xs sm:text-sm py-3 px-4 rounded-xl flyer-btn uppercase flex items-center justify-center gap-2"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>More Apps (IG / Snapchat / Telegram) 📱</span>
                  </button>
                )}

              {/* 4. Secondary Option: Download 9:16 Story Image PNG */}
              <button
                onClick={() => {
                  downloadFeedCardStoryPng(activeSharePost);
                  showToast('📸 Downloaded 9:16 Story Image (PNG)!');
                  setActiveSharePost(null);
                }}
                className="w-full bg-black text-neutral-300 hover:text-white font-display font-extrabold text-xs py-2.5 px-4 rounded-xl border-2 border-black uppercase flex items-center justify-center gap-2"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download 9:16 Story Image (PNG)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SCREEN 4: 9:16 STORY GENERATOR + WOW FEATURE #1 (DROP Q&A TO PUBLIC FEED)
         ===================================================================== */}
      {activeStoryMsg && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-emous-surface w-full max-w-3xl rounded-3xl p-5 sm:p-6 flyer-card grid grid-cols-1 md:grid-cols-2 gap-6 items-center my-auto">
            <div className="flex justify-center">
              <div
                style={{ backgroundColor: activeStoryTheme.canvasBg }}
                className="w-[250px] h-[444px] rounded-3xl p-4 flyer-card flex flex-col justify-center gap-4 relative overflow-hidden select-none"
              >
                <div
                  style={{
                    backgroundColor: activeStoryTheme.topCardBg,
                    color: activeStoryTheme.topCardText,
                  }}
                  className="rounded-2xl p-4 border-2 border-black shadow-brutal space-y-1.5"
                >
                  <p className="font-sans font-extrabold text-xs sm:text-sm leading-snug line-clamp-5">
                    “{activeStoryMsg.question}”
                  </p>
                </div>

                {replyText.trim().length > 0 && (
                  <div
                    style={{
                      backgroundColor: activeStoryTheme.bottomCardBg,
                      color: activeStoryTheme.bottomCardText,
                    }}
                    className="rounded-2xl p-4 border-2 border-black shadow-brutal space-y-1.5"
                  >
                    <span className="inline-block bg-black text-emous-yellow text-[9px] font-extrabold uppercase px-2 py-0.5 rounded">
                      @{currentHandle} REPLIED
                    </span>
                    <p className="font-sans font-extrabold text-xs sm:text-sm leading-snug line-clamp-4">
                      {replyText.trim()}
                    </p>
                  </div>
                )}

                <div className="text-center pt-2">
                  <span className="inline-block bg-emous-pink text-white font-display font-extrabold text-[10px] px-3 py-1 rounded-full border-2 border-black">
                    {BRAND.domain}/{currentHandle}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-extrabold uppercase text-emous-lime">
                    9:16 STORY & PUBLIC FEED GENERATOR
                  </span>
                  <h3 className="font-display font-extrabold text-xl sm:text-2xl">
                    Reply & Share Confession
                  </h3>
                </div>
                <button
                  onClick={() => {
                    if (
                      activeStoryMsg.burnAfterReading &&
                      !activeStoryMsg.isRead
                    ) {
                      flagInboxMessage(activeStoryMsg._id, true).catch(
                        () => {}
                      );
                      setInboxMessages((prev) =>
                        prev.filter((m) => m._id !== activeStoryMsg._id)
                      );
                      showToast(
                        '💣 Flash Burn Note self-destructed after reading!'
                      );
                    }
                    setActiveStoryMsg(null);
                  }}
                  className="bg-black text-white p-2 rounded-xl border-2 border-white/20"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-extrabold uppercase text-neutral-300 mb-1.5">
                  Your Comeback / Reply:
                </label>
                <textarea
                  value={replyText}
                  onChange={(e) =>
                    setReplyText(e.target.value.slice(0, BRAND.maxPostLength))
                  }
                  rows={3}
                  placeholder="Type your response for the bottom card..."
                  className="w-full bg-black text-white rounded-2xl p-3.5 border-2 border-white/25 font-sans font-bold text-sm sm:text-base focus:outline-none focus:border-emous-lime resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold uppercase text-neutral-300 mb-1.5">
                  Color Combo Contrast:
                </label>
                <div className="flex flex-wrap gap-2">
                  {STORY_COLOR_PAIRS.map((pair) => (
                    <button
                      key={pair.id}
                      type="button"
                      onClick={() => setStoryThemeId(pair.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 border-black ${
                        storyThemeId === pair.id
                          ? 'bg-emous-yellow text-black shadow-brutal'
                          : 'bg-black text-neutral-300'
                      }`}
                    >
                      {pair.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-1 space-y-2">
                <button
                  type="button"
                  disabled={isSavingReply}
                  onClick={() => handleSaveReplyAndShare('story')}
                  className="w-full bg-emous-pink text-white font-display font-extrabold text-sm py-3 px-5 rounded-2xl flyer-btn uppercase flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4 stroke-[2.5]" />
                  <span>Download 9:16 Story Image (PNG)</span>
                </button>

                {/* Wow Feature #1: Publish Q&A directly to the Public Visual Feed */}
                <button
                  type="button"
                  disabled={isSavingReply}
                  onClick={handleDropQaToPublicFeed}
                  className="w-full bg-emous-yellow text-black font-display font-extrabold text-xs sm:text-sm py-3 px-5 rounded-2xl flyer-btn uppercase flex items-center justify-center gap-2"
                >
                  <Flame className="w-4 h-4" />
                  <span>Publish Q&A to Public Feed 🔥</span>
                </button>

                <button
                  type="button"
                  disabled={isSavingReply}
                  onClick={() => handleSaveReplyAndShare('clean-only')}
                  className="w-full bg-emous-lime text-black font-display font-extrabold text-xs py-2.5 px-4 rounded-xl flyer-btn uppercase flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Save & Download Message Only (PNG)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 5: OPTION A + OPTION B — HANDLE SWITCHER & CONFIRMATION MODAL
         ===================================================================== */}
      {isHandleSwitcherOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-emous-surface w-full max-w-md rounded-3xl p-5 flyer-card space-y-4 my-auto border-2 border-black">
            <div className="flex items-center justify-between">
              <span className="bg-emous-yellow text-black font-display font-extrabold text-xs uppercase px-3 py-1 rounded-full border-2 border-black">
                🎭 MANAGE ANONYMOUS HANDLES
              </span>
              <button
                onClick={() => setIsHandleSwitcherOpen(false)}
                className="bg-black text-white p-1.5 rounded-xl border-2 border-white/20"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-black/80 rounded-2xl p-3.5 border-2 border-black space-y-1.5">
              <p className="text-xs font-extrabold text-emous-lime">
                Current Active Handle: @{currentHandle}
              </p>
              <p className="text-xs text-neutral-300 leading-relaxed">
                If you roll a new handle, <strong>@{currentHandle}</strong> and
                all messages sent to{' '}
                <span className="text-emous-yellow font-bold">
                  {BRAND.domain}/{currentHandle}
                </span>{' '}
                stay permanently linked to your device! You can switch back to
                any of your previous handles below at any time.
              </p>
            </div>

            {handleHistory.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-display font-extrabold uppercase text-neutral-400">
                  Your Saved Handles on This Device ({handleHistory.length}):
                </p>
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-1">
                  {handleHistory.map((h) => {
                    const isActive =
                      !demoGoldenWizardMode &&
                      h.toLowerCase() === currentHandle.toLowerCase();
                    return (
                      <button
                        key={h}
                        type="button"
                        onClick={async () => {
                          setDemoGoldenWizardMode(false);
                          const switched = await switchToSavedHandle(h);
                          setIdentity(switched);
                          if (switched.handleHistory?.length) {
                            setHandleHistory(switched.handleHistory);
                          }
                          setIsHandleSwitcherOpen(false);
                          showToast(`🎭 Switched active handle to @${switched.handle}`);
                        }}
                        className={`text-xs font-display font-extrabold px-3 py-1.5 rounded-xl border-2 border-black transition-all ${
                          isActive
                            ? 'bg-emous-lime text-black shadow-brutal'
                            : 'bg-black text-white hover:border-emous-yellow'
                        }`}
                      >
                        @{h} {isActive ? '✓ Active' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="pt-1 flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={async () => {
                  setDemoGoldenWizardMode(false);
                  const next = await rerollHandle();
                  setIdentity(next);
                  if (next.handleHistory?.length) {
                    setHandleHistory(next.handleHistory);
                  }
                  setIsHandleSwitcherOpen(false);
                  showToast(
                    `🎲 Switched to @${next.handle} (Previous handles saved!)`
                  );
                }}
                className="flex-1 bg-emous-pink text-white font-display font-extrabold text-xs sm:text-sm py-3 px-4 rounded-2xl flyer-btn uppercase flex items-center justify-center gap-1.5"
              >
                <Dices className="w-4 h-4" />
                <span>Roll New Handle 🎲</span>
              </button>

              <button
                type="button"
                onClick={() => setIsHandleSwitcherOpen(false)}
                className="bg-black text-neutral-300 hover:text-white font-display font-extrabold text-xs py-3 px-4 rounded-2xl border-2 border-black uppercase"
              >
                Keep @{currentHandle}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 6: WHATSAPP GROUP ADMIN ₦2,000 REWARD BANK CLAIM FORM
         ===================================================================== */}
      {isClaimModalOpen && hostSession && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-emous-surface w-full max-w-md rounded-3xl p-5 flyer-card space-y-4 my-auto border-2 border-black">
            <div className="flex items-center justify-between">
              <span className="bg-emous-lime text-black font-display font-extrabold text-xs uppercase px-3 py-1 rounded-full border-2 border-black">
                💰 CLAIM ₦2,000 ADMIN REWARD
              </span>
              <button
                onClick={() => setIsClaimModalOpen(false)}
                className="bg-black text-white p-1.5 rounded-xl border-2 border-white/20"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-black/80 rounded-2xl p-3 border border-emous-lime/40 text-xs space-y-1">
              <p className="font-extrabold text-emous-lime">
                ✓ Qualified Session: {hostSession.sessionCode} (
                {hostSession.uniqueDeviceCount}/{hostSession.targetDevices}{' '}
                Unique Devices)
              </p>
              <p className="text-neutral-300">
                Enter your Nigerian Bank / OPay / Kuda details below. After manual
                verification, ₦2,000 is transferred directly to your account!
              </p>
            </div>

            <form onSubmit={handleSubmitRewardClaim} className="space-y-3">
              <div>
                <label className="block text-[11px] font-extrabold uppercase text-neutral-300 mb-1">
                  WhatsApp Group Name
                </label>
                <input
                  type="text"
                  required
                  value={groupNameInput}
                  onChange={(e) => setGroupNameInput(e.target.value)}
                  placeholder="e.g. UNILAG Tech Hangout / Squad"
                  className="w-full bg-black text-white text-xs font-bold px-3.5 py-2.5 rounded-xl border border-white/25"
                />
              </div>

              <div>
                <label className="block text-[11px] font-extrabold uppercase text-neutral-300 mb-1">
                  Select Bank / Wallet
                </label>
                <select
                  value={claimBankName}
                  onChange={(e) => setClaimBankName(e.target.value)}
                  className="w-full bg-black text-white text-xs font-bold px-3.5 py-2.5 rounded-xl border border-white/25"
                >
                  {NIGERIAN_BANKS.map((bank) => (
                    <option key={bank} value={bank}>
                      {bank}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-neutral-300 mb-1">
                    10-Digit Account Number
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={10}
                    value={claimAccountNumber}
                    onChange={(e) =>
                      setClaimAccountNumber(e.target.value.replace(/\D/g, ''))
                    }
                    placeholder="8012345678"
                    className="w-full bg-black text-white text-xs font-bold px-3.5 py-2.5 rounded-xl border border-white/25"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold uppercase text-neutral-300 mb-1">
                    WhatsApp Phone Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={claimWhatsappNumber}
                    onChange={(e) => setClaimWhatsappNumber(e.target.value)}
                    placeholder="08012345678"
                    className="w-full bg-black text-white text-xs font-bold px-3.5 py-2.5 rounded-xl border border-white/25"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-extrabold uppercase text-neutral-300 mb-1">
                  Account Holder Name
                </label>
                <input
                  type="text"
                  required
                  value={claimAccountName}
                  onChange={(e) => setClaimAccountName(e.target.value)}
                  placeholder="Full Name on Account"
                  className="w-full bg-black text-white text-xs font-bold px-3.5 py-2.5 rounded-xl border border-white/25"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmittingClaim}
                className="w-full bg-emous-pink text-white font-display font-extrabold text-sm py-3 rounded-2xl flyer-btn uppercase disabled:opacity-50"
              >
                {isSubmittingClaim
                  ? 'Submitting...'
                  : 'Submit ₦2,000 Payout Request 🚀'}
              </button>

              {(hostSession.adminWhatsapp || BRAND.adminWhatsappNumber) && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <a
                    href={`https://api.whatsapp.com/send?phone=${(
                      hostSession.adminWhatsapp || BRAND.adminWhatsappNumber
                    )
                      .replace(/\D/g, '')
                      .replace(/^0/, '234')}&text=${encodeURIComponent(
                      `Hi Admin! Session ${hostSession.sessionCode} (@${currentHandle}) reached 30/30! Bank: ${claimBankName}, Acct: ${claimAccountNumber}, Name: ${claimAccountName}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-emous-lime text-black font-display font-extrabold text-[11px] py-2 px-3 rounded-xl border-2 border-black inline-flex items-center justify-center gap-1"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp Proof</span>
                  </a>
                  <a
                    href={`tel:${(
                      hostSession.adminWhatsapp || BRAND.adminWhatsappNumber
                    ).replace(/\s+/g, '')}`}
                    className="bg-black text-white font-display font-extrabold text-[11px] py-2 px-3 rounded-xl border border-white/25 inline-flex items-center justify-center gap-1"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Call Admin</span>
                  </a>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Minimal Footer with Tiny Clickable T&C & Privacy Links */}
      <footer className="max-w-5xl mx-auto px-4 pt-8 pb-6 text-center text-[11px] text-neutral-500 flex items-center justify-center gap-3">
        <span>emous — {BRAND.tagline}</span>
        <span>•</span>
        <Link
          href="/terms"
          className="underline text-neutral-400 hover:text-emous-lime font-bold"
        >
          T&amp;C
        </Link>
        <span>•</span>
        <Link
          href="/privacy"
          className="underline text-neutral-400 hover:text-emous-pink font-bold"
        >
          Privacy
        </Link>
      </footer>
    </div>
  );
}
