import {
  ALL_BACKGROUNDS,
  AnalyticsSummaryDTO,
  CardBackground,
  classifyPostTopics,
  CURATED_GRADIENTS,
  CURATED_UNSPLASH_IMAGES,
  GameLeaderboardEntryDTO,
  GameLobbyMatchDTO,
  GameMode,
  GameQuestionPublicDTO,
  GameTopic,
  GameWinnerDTO,
  generateRandomHandle,
  HostSessionDTO,
  InboxMessageDTO,
  POPULAR_TAGS,
  PostCommentDTO,
  PostDTO,
  PostPollDTO,
  ReactionCounts,
  ReactionType,
  RewardClaimDTO,
  TrendingPhraseItem,
  TrendingTagItem,
  UserIdentityDTO,
} from '@shared/index';

export const OFFLINE_SEED_POSTS: PostDTO[] = [
  {
    _id: 'seed-post-1',
    authorHandle: 'GoldenWizard',
    content:
      'Told my boss at the office my Wi-Fi crashed during the 4PM work standup when I was actually already in line for rooftop tacos & margaritas 🌮🤫',
    tag: '#Work',
    categories: ['#Work', '#NightOut'],
    keywords: ['boss', 'office', 'work', 'standup', 'rooftop', 'tacos', 'margaritas'],
    background: CURATED_GRADIENTS[0],
    location: {
      type: 'Point',
      coordinates: [-74.006, 40.7128],
      label: '0.4 mi away',
    },
    reactions: { fire: 14, skull: 8, eyes: 5, heart: 3 },
    myReactions: [],
    comments: [
      {
        _id: 'seed-comment-1',
        authorHandle: 'NeonPanther',
        text: 'Honestly the 4PM Friday standup deserves to be skipped every week 😂🔥',
        isOp: false,
        createdAt: new Date(Date.now() - 1000 * 60 * 4).toISOString(),
      },
    ],
    commentsCount: 1,
    flagsCount: 0,
    isHidden: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 8).toISOString(),
  },
  {
    _id: 'seed-post-2',
    authorHandle: 'NeonPanther',
    content:
      'Whoever was wearing the vintage neon green puffer at the 2AM warehouse rave party last night... we locked eyes 3 times. Drop a sign 👀⚡',
    tag: '#NightOut',
    categories: ['#NightOut', '#SexAndDating'],
    keywords: ['warehouse', 'rave', 'party', '2am', 'night'],
    background: CURATED_UNSPLASH_IMAGES[2],
    location: {
      type: 'Point',
      coordinates: [-73.998, 40.7205],
      label: '1.1 mi away',
    },
    reactions: { fire: 22, skull: 2, eyes: 19, heart: 11 },
    myReactions: [],
    comments: [],
    commentsCount: 0,
    flagsCount: 0,
    isHidden: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 24).toISOString(),
  },
  {
    _id: 'seed-post-3',
    authorHandle: 'AcidRebel',
    content:
      'My gym crush finally asked to spot me on bench press today and I forgot how to count past 4 reps 💀🏋️‍♂️',
    tag: '#Gym',
    categories: ['#Gym', '#SexAndDating'],
    keywords: ['gym', 'crush', 'bench', 'workout'],
    background: CURATED_GRADIENTS[1],
    location: {
      type: 'Point',
      coordinates: [-74.012, 40.708],
      label: '0.8 mi away',
    },
    reactions: { fire: 31, skull: 6, eyes: 4, heart: 18 },
    myReactions: [],
    comments: [],
    commentsCount: 0,
    flagsCount: 0,
    isHidden: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 47).toISOString(),
  },
  {
    _id: 'seed-post-4',
    authorHandle: 'CyberViper',
    content:
      'Put my semester campus allowance into a Solana crypto memecoin at 3AM and woke up up 400%. Paying off the whole hostel dorm tuition 🚀💎',
    tag: '#Crypto',
    categories: ['#Crypto', '#Campus'],
    keywords: ['crypto', 'solana', 'memecoin', 'campus', 'semester', 'hostel', 'dorm'],
    background: CURATED_UNSPLASH_IMAGES[0],
    location: {
      type: 'Point',
      coordinates: [-73.989, 40.7308],
      label: '1.9 mi away',
    },
    reactions: { fire: 9, skull: 27, eyes: 7, heart: 4 },
    myReactions: [],
    comments: [],
    commentsCount: 0,
    flagsCount: 0,
    isHidden: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
  },
  {
    _id: 'seed-post-5',
    authorHandle: 'GoldenWizard',
    content:
      'Sneaky link confession: hooking up with someone from the office HR department is all fun and games until you both get invited to the same 9AM meeting 👀🔥',
    tag: '#SexAndDating',
    categories: ['#SexAndDating', '#Work'],
    keywords: ['sneaky', 'sex', 'dating', 'office', 'hr', 'meeting', 'work'],
    background: CURATED_GRADIENTS[3],
    location: {
      type: 'Point',
      coordinates: [-74.001, 40.718],
      label: '0.6 mi away',
    },
    reactions: { fire: 7, skull: 3, eyes: 15, heart: 24 },
    myReactions: [],
    comments: [],
    commentsCount: 0,
    flagsCount: 0,
    isHidden: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 140).toISOString(),
  },
];

function resolveApiBase(): string {
  const raw =
    process.env.NEXT_PUBLIC_API_URL ||
    (typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
      ? '/api/v1'
      : 'http://localhost:4000/api/v1');

  const trimmed = raw.trim().replace(/\/+$/, '');
  if (trimmed === '/api/v1') return trimmed;
  if (trimmed.endsWith('/api/v1')) return trimmed;
  if (trimmed.endsWith('/api')) return `${trimmed}/v1`;
  return `${trimmed}/api/v1`;
}

const API_BASE = resolveApiBase();

const STORAGE_DEVICE_KEY = 'emous_device_fingerprint_v1';
const STORAGE_HANDLE_KEY = 'emous_user_handle_v1';
const STORAGE_HANDLE_HISTORY_KEY = 'emous_user_handle_history_v1';

export function getSavedHandleHistory(currentHandle?: string): string[] {
  if (typeof window === 'undefined') {
    return currentHandle ? [currentHandle] : [];
  }
  try {
    const raw = JSON.parse(
      localStorage.getItem(STORAGE_HANDLE_HISTORY_KEY) || '[]'
    );
    const list = Array.isArray(raw) ? raw : [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const h of [currentHandle, ...list]) {
      if (!h || typeof h !== 'string') continue;
      const clean = h.trim();
      const lower = clean.toLowerCase();
      if (!clean || seen.has(lower)) continue;
      seen.add(lower);
      out.push(clean);
    }
    localStorage.setItem(STORAGE_HANDLE_HISTORY_KEY, JSON.stringify(out));
    return out;
  } catch {
    return currentHandle ? [currentHandle] : [];
  }
}

function mergeAndSaveHandleHistory(
  currentHandle: string,
  serverHistory?: string[]
): string[] {
  if (typeof window === 'undefined') return [currentHandle];
  const local = getSavedHandleHistory(currentHandle);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const h of [currentHandle, ...(serverHistory || []), ...local]) {
    if (!h || typeof h !== 'string') continue;
    const clean = h.trim();
    const lower = clean.toLowerCase();
    if (!clean || seen.has(lower)) continue;
    seen.add(lower);
    out.push(clean);
  }
  try {
    localStorage.setItem(STORAGE_HANDLE_HISTORY_KEY, JSON.stringify(out));
  } catch {}
  return out;
}

/**
 * Generates or retrieves a deterministic browser fingerprint + local token
 * so users never need credentials.
 */
export function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return 'ssr-device';
  let stored = localStorage.getItem(STORAGE_DEVICE_KEY);
  if (stored) return stored;

  const nav = window.navigator;
  const screenInfo = `${window.screen?.width || 0}x${window.screen?.height || 0}x${
    window.screen?.colorDepth || 24
  }`;
  const rawSignals = [
    nav.userAgent,
    nav.language,
    screenInfo,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    Math.random().toString(36).slice(2),
    Date.now().toString(36),
  ].join('|');

  let hash = 2166136261;
  for (let i = 0; i < rawSignals.length; i++) {
    hash ^= rawSignals.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const fingerprint = `web-${(hash >>> 0).toString(16)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;

  localStorage.setItem(STORAGE_DEVICE_KEY, fingerprint);
  return fingerprint;
}

export async function initZeroFrictionIdentity(): Promise<UserIdentityDTO> {
  const deviceId = getOrCreateDeviceId();
  const cachedHandle =
    typeof window !== 'undefined'
      ? localStorage.getItem(STORAGE_HANDLE_KEY)
      : null;

  try {
    const res = await fetch(`${API_BASE}/identity/init`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-device-id': deviceId,
      },
      body: JSON.stringify({
        deviceId,
        preferredHandle: cachedHandle || undefined,
      }),
    });
    if (res.ok) {
      const data: UserIdentityDTO = await res.json();
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_HANDLE_KEY, data.handle);
      }
      const history = mergeAndSaveHandleHistory(data.handle, data.handleHistory);
      return { ...data, handleHistory: history };
    }
  } catch {
    // Fallback if backend is offline
  }

  const fallbackHandle = cachedHandle || generateRandomHandle(false);
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_HANDLE_KEY, fallbackHandle);
  }
  const history = mergeAndSaveHandleHistory(fallbackHandle, []);
  return {
    deviceId,
    handle: fallbackHandle,
    handleHistory: history,
    inboxLink: `emous.vercel.app/${fallbackHandle}`,
    createdAt: new Date().toISOString(),
  };
}

export async function rerollHandle(): Promise<UserIdentityDTO> {
  const deviceId = getOrCreateDeviceId();
  const prevHandle =
    typeof window !== 'undefined'
      ? localStorage.getItem(STORAGE_HANDLE_KEY) || undefined
      : undefined;
  try {
    const res = await fetch(`${API_BASE}/identity/reroll`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-device-id': deviceId,
      },
      body: JSON.stringify({ deviceId }),
    });
    if (res.ok) {
      const data: UserIdentityDTO = await res.json();
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_HANDLE_KEY, data.handle);
      }
      const history = mergeAndSaveHandleHistory(data.handle, [
        ...(data.handleHistory || []),
        ...(prevHandle ? [prevHandle] : []),
      ]);
      return { ...data, handleHistory: history };
    }
  } catch {
    // Offline fallback
  }

  const nextHandle = generateRandomHandle(false);
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_HANDLE_KEY, nextHandle);
  }
  const history = mergeAndSaveHandleHistory(
    nextHandle,
    prevHandle ? [prevHandle] : []
  );
  return {
    deviceId,
    handle: nextHandle,
    handleHistory: history,
    inboxLink: `emous.vercel.app/${nextHandle}`,
    createdAt: new Date().toISOString(),
  };
}

export async function switchToSavedHandle(
  targetHandle: string
): Promise<UserIdentityDTO> {
  const deviceId = getOrCreateDeviceId();
  const cleanHandle = targetHandle.trim().replace(/^@/, '');
  try {
    const res = await fetch(`${API_BASE}/identity/switch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-device-id': deviceId,
      },
      body: JSON.stringify({ deviceId, handle: cleanHandle }),
    });
    if (res.ok) {
      const data: UserIdentityDTO = await res.json();
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_HANDLE_KEY, data.handle);
      }
      const history = mergeAndSaveHandleHistory(data.handle, data.handleHistory);
      return { ...data, handleHistory: history };
    }
  } catch {
    // Offline fallback
  }

  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_HANDLE_KEY, cleanHandle);
  }
  const history = mergeAndSaveHandleHistory(cleanHandle, []);
  return {
    deviceId,
    handle: cleanHandle,
    handleHistory: history,
    inboxLink: `emous.vercel.app/${cleanHandle}`,
    createdAt: new Date().toISOString(),
  };
}

export async function fetchPosts(params: {
  mode: 'global' | 'near';
  tag?: string;
  phrase?: string;
  lat?: number;
  lng?: number;
  limit?: number;
}): Promise<{
  posts: PostDTO[];
  popularTags: readonly string[];
  trendingTags?: TrendingTagItem[];
  trendingPhrases?: TrendingPhraseItem[];
}> {
  const deviceId = getOrCreateDeviceId();
  const qs = new URLSearchParams({ mode: params.mode });
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.tag && params.tag !== 'All') {
    qs.set('tag', params.tag);
  }
  if (params.phrase) {
    qs.set('phrase', params.phrase);
  }
  if (
    params.mode === 'near' &&
    params.lat !== undefined &&
    params.lng !== undefined
  ) {
    qs.set('lat', String(params.lat));
    qs.set('lng', String(params.lng));
    qs.set('radiusMiles', '5');
  }

  try {
    const res = await fetch(`${API_BASE}/posts?${qs.toString()}`, {
      headers: { 'x-device-id': deviceId },
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.posts)) {
        if (
          data.posts.length > 0 ||
          (params.tag && params.tag !== 'All') ||
          params.phrase
        ) {
          return data;
        }
      }
    }
  } catch {
    // Fallback below if Render is waking up from cold start
  }

  let fallbackPosts = [...OFFLINE_SEED_POSTS];
  if (typeof window !== 'undefined') {
    try {
      const cached = JSON.parse(
        localStorage.getItem('emous_posts_cache_v1') || '[]'
      );
      if (Array.isArray(cached) && cached.length > 0) {
        fallbackPosts = cached;
      }
    } catch {}
  }

  if (params.tag && params.tag !== 'All') {
    const targetTag = (
      params.tag.startsWith('#') ? params.tag : `#${params.tag}`
    ).toLowerCase();
    fallbackPosts = fallbackPosts.filter((p) => {
      const analyzed = classifyPostTopics(p.content, p.tag);
      const cats = (p.categories || analyzed.matchedCategories).map((c) =>
        c.toLowerCase()
      );
      return p.tag.toLowerCase() === targetTag || cats.includes(targetTag);
    });
  }

  if (params.phrase) {
    const targetPhrase = params.phrase.toLowerCase();
    fallbackPosts = fallbackPosts.filter((p) =>
      p.content.toLowerCase().includes(targetPhrase)
    );
  }

  return {
    posts: fallbackPosts,
    popularTags: POPULAR_TAGS,
  };
}

export async function fetchTrendingData(
  period: '24h' | '7d' | 'all' = 'all'
): Promise<{
  period: string;
  trendingTags: TrendingTagItem[];
  trendingPhrases: TrendingPhraseItem[];
  dynamicTags: string[];
}> {
  try {
    const res = await fetch(
      `${API_BASE}/posts/trending?period=${encodeURIComponent(period)}`,
      { cache: 'no-store' }
    );
    if (res.ok) {
      return await res.json();
    }
  } catch {}

  return {
    period,
    trendingTags: POPULAR_TAGS.map((tag, idx) => ({
      tag,
      count: Math.max(1, 6 - idx),
      reactionsCount: (8 - idx) * 7,
      score: (6 - idx) * 10 + (8 - idx) * 7,
    })),
    trendingPhrases: [
      { phrase: 'work', category: '#Work', count: 5, score: 85 },
      { phrase: 'office', category: '#Work', count: 4, score: 74 },
      { phrase: 'crypto', category: '#Crypto', count: 4, score: 71 },
      { phrase: 'sex', category: '#SexAndDating', count: 3, score: 68 },
      { phrase: 'gym', category: '#Gym', count: 3, score: 64 },
      { phrase: 'crush', category: '#SexAndDating', count: 3, score: 59 },
      { phrase: 'campus', category: '#Campus', count: 3, score: 52 },
      { phrase: 'politics', category: '#Politics', count: 2, score: 40 },
      { phrase: 'religion', category: '#Religion', count: 2, score: 38 },
    ],
    dynamicTags: [...POPULAR_TAGS],
  };
}

export async function addPostComment(
  postId: string,
  text: string,
  authorHandle: string
): Promise<{
  _id: string;
  comment: PostCommentDTO;
  comments: PostCommentDTO[];
  commentsCount: number;
}> {
  const deviceId = getOrCreateDeviceId();
  try {
    const res = await fetch(`${API_BASE}/posts/${postId}/comments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-device-id': deviceId,
      },
      body: JSON.stringify({ text, authorHandle, deviceId }),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch {}

  const localComment: PostCommentDTO = {
    _id: `comment-${Date.now()}`,
    authorHandle,
    text: text.trim(),
    isOp: false,
    createdAt: new Date().toISOString(),
  };
  return {
    _id: postId,
    comment: localComment,
    comments: [localComment],
    commentsCount: 1,
  };
}

export async function createPost(payload: {
  content: string;
  tag?: string;
  background: CardBackground;
  authorHandle?: string;
  lat?: number;
  lng?: number;
  poll?: { optionA: string; optionB: string };
  qaCard?: { question: string; reply: string };
}): Promise<PostDTO> {
  const deviceId = getOrCreateDeviceId();
  const analyzed = classifyPostTopics(payload.content, payload.tag);

  try {
    const res = await fetch(`${API_BASE}/posts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-device-id': deviceId,
      },
      body: JSON.stringify({
        ...payload,
        tag: analyzed.primaryTag,
        deviceId,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      return data.post;
    }
    const err = await res.json().catch(() => ({}));
    if (res.status === 400 || res.status === 429) {
      throw new Error(err.error || 'Blocked by Safety Shield');
    }
  } catch (err: any) {
    if (
      err?.message?.includes('Safety Shield') ||
      err?.message?.includes('Whoa there')
    ) {
      throw err;
    }
  }

  const localPost: PostDTO = {
    _id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    authorHandle: payload.authorHandle || 'GoldenWizard',
    content: payload.content.trim(),
    tag: analyzed.primaryTag,
    categories: analyzed.matchedCategories,
    keywords: analyzed.keywords,
    background: payload.background || CURATED_GRADIENTS[0],
    location:
      payload.lat !== undefined && payload.lng !== undefined
        ? {
            type: 'Point',
            coordinates: [payload.lng, payload.lat],
            label: 'Near You',
          }
        : undefined,
    reactions: { fire: 0, skull: 0, eyes: 0, heart: 0 },
    myReactions: [],
    comments: [],
    commentsCount: 0,
    poll:
      payload.poll?.optionA && payload.poll?.optionB
        ? {
            optionA: { id: 'A', text: payload.poll.optionA, votes: 0 },
            optionB: { id: 'B', text: payload.poll.optionB, votes: 0 },
            totalVotes: 0,
            myVote: null,
          }
        : undefined,
    qaCard: payload.qaCard,
    flagsCount: 0,
    isFlaggedByMe: false,
    isHidden: false,
    createdAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      const existing = JSON.parse(
        localStorage.getItem('emous_posts_cache_v1') || '[]'
      );
      const base =
        Array.isArray(existing) && existing.length > 0
          ? existing
          : [...OFFLINE_SEED_POSTS];
      base.unshift(localPost);
      localStorage.setItem(
        'emous_posts_cache_v1',
        JSON.stringify(base.slice(0, 60))
      );
    } catch {}
  }

  return localPost;
}

export async function reactToPost(
  postId: string,
  type: ReactionType
): Promise<{
  _id: string;
  type: ReactionType;
  action: 'added' | 'removed';
  reactions: ReactionCounts;
  myReactions: ReactionType[];
}> {
  const deviceId = getOrCreateDeviceId();
  const res = await fetch(`${API_BASE}/posts/${postId}/react`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-device-id': deviceId,
    },
    body: JSON.stringify({ deviceId, type }),
  });
  if (!res.ok) throw new Error('Failed to react to post');
  return res.json();
}

export async function voteOnPostPoll(
  postId: string,
  option: 'A' | 'B'
): Promise<{ _id: string; poll: PostPollDTO }> {
  const deviceId = getOrCreateDeviceId();
  const res = await fetch(`${API_BASE}/posts/${postId}/poll`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-device-id': deviceId,
    },
    body: JSON.stringify({ deviceId, option }),
  });
  if (!res.ok) throw new Error('Failed to vote on poll');
  return res.json();
}

export async function flagPost(postId: string): Promise<{
  _id: string;
  flagsCount: number;
  isHidden: boolean;
  message: string;
}> {
  const deviceId = getOrCreateDeviceId();
  const res = await fetch(`${API_BASE}/posts/${postId}/flag`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-device-id': deviceId,
    },
    body: JSON.stringify({ deviceId }),
  });
  if (!res.ok) throw new Error('Failed to flag post');
  return res.json();
}

export async function shuffleCardBackground(
  excludeId?: string
): Promise<CardBackground> {
  try {
    const qs = new URLSearchParams();
    if (excludeId) qs.set('excludeId', excludeId);
    const queryStr = qs.toString();
    const res = await fetch(
      `${API_BASE}/backgrounds/shuffle${queryStr ? `?${queryStr}` : ''}`,
      { cache: 'no-store' }
    );
    if (res.ok) {
      const data = await res.json();
      return data.background;
    }
  } catch {
    // Offline fallback
  }
  const candidates = ALL_BACKGROUNDS.filter((b) => b.id !== excludeId);
  return (
    candidates[Math.floor(Math.random() * candidates.length)] ||
    CURATED_GRADIENTS[0]
  );
}

export async function fetchInbox(handle: string): Promise<{
  handle: string;
  handleHistory?: string[];
  inboxLink: string;
  count: number;
  unreadCount: number;
  messages: InboxMessageDTO[];
}> {
  const deviceId = getOrCreateDeviceId();
  const inboxCacheKey = `emous_inbox_cache_v1_${handle.toLowerCase()}`;
  try {
    const res = await fetch(
      `${API_BASE}/inbox?handle=${encodeURIComponent(handle)}`,
      {
        headers: { 'x-device-id': deviceId },
        cache: 'no-store',
      }
    );
    if (res.ok) {
      const data = await res.json();
      if (
        Array.isArray(data.handleHistory) &&
        handle.toLowerCase() !== 'goldenwizard'
      ) {
        mergeAndSaveHandleHistory(handle, data.handleHistory);
      }
      return data;
    }
  } catch {
    // Fallback below
  }

  let fallbackMessages: InboxMessageDTO[] = [];
  if (typeof window !== 'undefined') {
    try {
      fallbackMessages = JSON.parse(
        localStorage.getItem(inboxCacheKey) || '[]'
      );
    } catch {}
  }

  if (fallbackMessages.length === 0 && handle.toLowerCase() === 'goldenwizard') {
    const now = new Date().toISOString();
    const exp = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    fallbackMessages = [
      {
        _id: 'seed-inbox-1',
        recipientHandle: 'GoldenWizard',
        question:
          'Be honest... who at the Friday hangout were you actually hoping would show up? 👀🔥',
        reply:
          'Nice try lol, if they see this story they already know who they are 🤫✨',
        repliedAt: now,
        themeId: 'story-pink-lime',
        isRead: true,
        flagsCount: 0,
        isHidden: false,
        createdAt: now,
        expiresAt: exp,
      },
      {
        _id: 'seed-inbox-2',
        recipientHandle: 'GoldenWizard',
        question:
          'Your Spotify playlists are elite. Drop your top late-night drive track right now 🎧',
        themeId: 'story-yellow-pink',
        isRead: false,
        flagsCount: 0,
        isHidden: false,
        createdAt: now,
        expiresAt: exp,
      },
    ];
  }

  return {
    handle,
    inboxLink: `emous.vercel.app/ask/${handle}`,
    count: fallbackMessages.length,
    unreadCount: fallbackMessages.filter((m) => !m.isRead).length,
    messages: fallbackMessages,
  };
}

/**
 * Computes a browser-independent physical device hardware signature (GPU, screen, cores, OS platform)
 * so switching browsers (Chrome -> Safari -> Firefox) on the same phone/computer maps to the same device.
 */
export function getHardwareSignature(): string {
  if (typeof window === 'undefined') return 'ssr-hw';
  try {
    const nav: any = window.navigator;
    const screenSig = `${window.screen?.width || 0}x${window.screen?.height || 0}x${
      window.screen?.colorDepth || 24
    }`;
    const cores = nav?.hardwareConcurrency || 0;
    const platform = nav?.platform || 'unknown';
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    let gpu = '';
    try {
      const canvas = document.createElement('canvas');
      const gl: any =
        canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (gl) {
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '' : '';
      }
    } catch {}
    return `${platform}|${screenSig}|c${cores}|${tz}|${String(gpu).slice(0, 48)}`;
  } catch {
    return 'unknown-hw';
  }
}

export async function sendAnonymousInboxMessage(
  recipientHandle: string,
  question: string,
  themeId?: string,
  burnAfterReading?: boolean,
  sessionCode?: string
): Promise<{
  success: boolean;
  message: string;
  rewardCredit?: { credited: boolean; reason?: string };
  item: InboxMessageDTO;
}> {
  const deviceId = getOrCreateDeviceId();
  const hardwareSig = getHardwareSignature();
  try {
    const res = await fetch(
      `${API_BASE}/inbox/${encodeURIComponent(recipientHandle)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-device-id': deviceId,
        },
        body: JSON.stringify({
          question,
          themeId,
          burnAfterReading: Boolean(burnAfterReading),
          deviceId,
          hardwareSig,
          sessionCode,
          source:
            typeof document !== 'undefined' &&
            document.referrer.toLowerCase().includes('whatsapp')
              ? 'whatsapp'
              : sessionCode
              ? 'whatsapp'
              : 'direct',
        }),
      }
    );
    if (res.ok) {
      const data = await res.json();
      if (typeof window !== 'undefined' && data.item) {
        try {
          const key = `emous_inbox_cache_v1_${recipientHandle.toLowerCase()}`;
          const existing = JSON.parse(localStorage.getItem(key) || '[]');
          existing.unshift(data.item);
          localStorage.setItem(key, JSON.stringify(existing.slice(0, 80)));
        } catch {}
      }
      return data;
    }
    const err = await res.json().catch(() => ({}));
    if (res.status === 400 || res.status === 429) {
      throw new Error(err.error || 'Blocked by Safety Shield');
    }
  } catch (err: any) {
    if (
      err?.message?.includes('Safety Shield') ||
      err?.message?.includes('Whoa there')
    ) {
      throw err;
    }
  }

  const now = new Date().toISOString();
  const localItem: InboxMessageDTO = {
    _id: `local-inbox-${Date.now()}`,
    recipientHandle,
    question: question.trim(),
    themeId: themeId || 'story-pink-lime',
    isRead: false,
    flagsCount: 0,
    isHidden: false,
    createdAt: now,
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      const key = `emous_inbox_cache_v1_${recipientHandle.toLowerCase()}`;
      const existing = JSON.parse(localStorage.getItem(key) || '[]');
      existing.unshift(localItem);
      localStorage.setItem(key, JSON.stringify(existing.slice(0, 80)));
    } catch {}
  }

  return {
    success: true,
    message: `Secret message safely delivered to @${recipientHandle}! 🚀`,
    item: localItem,
  };
}

export async function replyToInboxMessage(
  messageId: string,
  reply: string,
  themeId?: string
): Promise<InboxMessageDTO> {
  const res = await fetch(`${API_BASE}/inbox/${messageId}/reply`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reply, themeId }),
  });
  if (!res.ok) throw new Error('Failed to save reply');
  const data = await res.json();
  return data.message;
}

export async function flagInboxMessage(
  messageId: string,
  instantHide = false
): Promise<{ _id: string; flagsCount: number; isHidden: boolean }> {
  const deviceId = getOrCreateDeviceId();
  const res = await fetch(`${API_BASE}/inbox/${messageId}/flag`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-device-id': deviceId,
    },
    body: JSON.stringify({ deviceId, instantHide }),
  });
  if (!res.ok) throw new Error('Failed to flag message');
  return res.json();
}

// ============================================================================
// Analytics & WhatsApp Group Admin ₦2,000 Loyalty API Helpers
// ============================================================================

export function detectTrafficSource(): string {
  if (typeof window === 'undefined') return 'direct';
  const ref = (document.referrer || '').toLowerCase();
  const params = new URLSearchParams(window.location.search);
  if (params.get('g') || ref.includes('whatsapp') || ref.includes('wa.me')) {
    return 'whatsapp';
  }
  if (ref.includes('twitter') || ref.includes('t.co') || ref.includes('x.com')) {
    return 'twitter';
  }
  if (ref.includes('instagram')) return 'instagram';
  return 'direct';
}

export async function pingAnalytics(params: {
  eventType:
    | 'page_view'
    | 'receiver_open'
    | 'post_create'
    | 'inbox_send'
    | 'comment_add'
    | 'share_click';
  route?: string;
  handle?: string;
  sessionCode?: string;
}) {
  const deviceId = getOrCreateDeviceId();
  if (!deviceId || deviceId === 'ssr-device') return;
  try {
    await fetch(`${API_BASE}/analytics/ping`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-device-id': deviceId,
      },
      body: JSON.stringify({
        deviceId,
        eventType: params.eventType,
        route: params.route || '/',
        handle: params.handle,
        sessionCode: params.sessionCode,
        source: detectTrafficSource(),
      }),
    });
  } catch {
    // Non-fatal analytics ping
  }
}

export async function getOrStartHostSession(params: {
  handle: string;
  groupName?: string;
  forceNew?: boolean;
}): Promise<HostSessionDTO> {
  const deviceId = getOrCreateDeviceId();
  const res = await fetch(`${API_BASE}/loyalty/session`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-device-id': deviceId,
    },
    body: JSON.stringify({
      deviceId,
      handle: params.handle,
      groupName: params.groupName,
      forceNew: params.forceNew,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Could not start game session');
  }
  const data = await res.json();
  return data.session;
}

export async function trackLoyaltyPlayer(params: {
  sessionCode?: string;
  handle?: string;
}) {
  const deviceId = getOrCreateDeviceId();
  try {
    await fetch(`${API_BASE}/loyalty/track`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-device-id': deviceId,
      },
      body: JSON.stringify({
        deviceId,
        sessionCode: params.sessionCode,
        handle: params.handle,
      }),
    });
  } catch {}
}

export async function submitRewardClaim(payload: {
  sessionCode: string;
  groupName: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  whatsappNumber: string;
}): Promise<{ message: string; claim: RewardClaimDTO; session: HostSessionDTO }> {
  const deviceId = getOrCreateDeviceId();
  const res = await fetch(`${API_BASE}/loyalty/claim`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-device-id': deviceId,
    },
    body: JSON.stringify({ ...payload, deviceId }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Failed to submit reward claim');
  }
  return data;
}

export async function fetchAnalyticsSummary(
  adminSecret: string,
  days = 14
): Promise<AnalyticsSummaryDTO> {
  const res = await fetch(`${API_BASE}/analytics/summary?days=${days}`, {
    headers: { 'x-admin-secret': adminSecret },
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Unauthorized');
  return data;
}

export async function fetchAdminClaims(adminSecret: string): Promise<{
  claims: RewardClaimDTO[];
  sessions: HostSessionDTO[];
}> {
  const res = await fetch(`${API_BASE}/loyalty/admin/claims`, {
    headers: { 'x-admin-secret': adminSecret },
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Unauthorized');
  return data;
}

export async function updateAdminClaimStatus(
  adminSecret: string,
  claimId: string,
  payload: {
    status: 'pending' | 'paid' | 'rejected';
    paymentReference?: string;
    adminNote?: string;
  }
): Promise<{ claim: RewardClaimDTO }> {
  const res = await fetch(`${API_BASE}/loyalty/admin/claims/${claimId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-secret': adminSecret,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to update claim');
  return data;
}

export async function fetchAdminGameWinners(adminSecret: string): Promise<{
  winners: GameWinnerDTO[];
}> {
  const res = await fetch(`${API_BASE}/game/admin/winners`, {
    headers: { 'x-admin-secret': adminSecret },
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Unauthorized');
  return data;
}

export async function updateAdminGameWinnerStatus(
  adminSecret: string,
  winnerId: string,
  status: 'pending' | 'paid' | 'rejected'
): Promise<{ winner: GameWinnerDTO }> {
  const res = await fetch(`${API_BASE}/game/admin/winners/${winnerId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-secret': adminSecret,
    },
    body: JSON.stringify({ status }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to update winner');
  return data;
}

export async function fetchWebGameStatus(testerKey?: string): Promise<{
  playsUsedToday: number;
  playsRemaining: number;
  maxPlaysPerDay: number;
  isTester?: boolean;
  leaderboard: GameLeaderboardEntryDTO[];
  lobby: GameLobbyMatchDTO[];
}> {
  const deviceId = getOrCreateDeviceId();
  const headers: Record<string, string> = { 'x-device-id': deviceId };
  if (testerKey) headers['x-tester-key'] = testerKey;
  const qs = new URLSearchParams({ deviceId });
  if (testerKey) qs.set('testerKey', testerKey);
  const res = await fetch(
    `${API_BASE}/game/status?${qs.toString()}`,
    { headers, cache: 'no-store' }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to load game status');
  return data;
}

export async function startWebGame(payload: {
  handle: string;
  mode: GameMode;
  topic: GameTopic;
  action?: 'create' | 'automatch' | 'join';
  inviteCode?: string;
  testerKey?: string;
}): Promise<{
  matchId: string;
  inviteCode: string;
  mode: GameMode;
  topic: string;
  status: string;
  secondsPerQuestion: number;
  questions: GameQuestionPublicDTO[];
}> {
  const deviceId = getOrCreateDeviceId();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-device-id': deviceId,
  };
  if (payload.testerKey) headers['x-tester-key'] = payload.testerKey;
  const res = await fetch(`${API_BASE}/game/start`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ ...payload, deviceId }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Could not start game');
  return data;
}

export async function quitWebGame(matchId: string): Promise<void> {
  const deviceId = getOrCreateDeviceId();
  await fetch(`${API_BASE}/game/quit`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-device-id': deviceId,
    },
    body: JSON.stringify({ matchId, deviceId }),
  }).catch(() => {});
}

export async function submitWebGame(payload: {
  matchId: string;
  answers: number[];
  totalTimeMs: number;
}): Promise<{
  matchId: string;
  inviteCode: string;
  mode: GameMode;
  status: string;
  score: number;
  totalQuestions: number;
  totalTimeMs: number;
  wonPrize: boolean;
  winningCode?: string;
  waitingForOpponent: boolean;
  outcomeMessage: string;
  winnerHandle?: string;
}> {
  const deviceId = getOrCreateDeviceId();
  const res = await fetch(`${API_BASE}/game/submit`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-device-id': deviceId,
    },
    body: JSON.stringify({ ...payload, deviceId }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Could not submit answers');
  return data;
}

export async function pollWebGameMatch(matchId: string): Promise<{
  status: string;
  winnerHandle?: string;
  wonPrize: boolean;
  winningCode?: string;
}> {
  const deviceId = getOrCreateDeviceId();
  const res = await fetch(
    `${API_BASE}/game/match/${matchId}?deviceId=${encodeURIComponent(deviceId)}`,
    { headers: { 'x-device-id': deviceId }, cache: 'no-store' }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to poll match');
  return data;
}

export async function deleteAdminPost(
  adminSecret: string,
  postId: string
): Promise<{ deleted: boolean; _id: string }> {
  const res = await fetch(`${API_BASE}/posts/admin/${postId}`, {
    method: 'DELETE',
    headers: { 'x-admin-secret': adminSecret },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to delete post');
  return data;
}

export { POPULAR_TAGS };
