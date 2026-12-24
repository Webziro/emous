import {
  ALL_BACKGROUNDS,
  CardBackground,
  CURATED_GRADIENTS,
  CURATED_UNSPLASH_IMAGES,
  GameLeaderboardEntryDTO,
  GameLobbyMatchDTO,
  GameMode,
  GameQuestionPublicDTO,
  GameTopic,
  generateRandomHandle,
  InboxMessageDTO,
  PostDTO,
  ReactionCounts,
  ReactionType,
  TrendingPhraseItem,
  TrendingTagItem,
  UserIdentityDTO,
} from '../../shared';

export const MOBILE_SEED_POSTS: PostDTO[] = [
  {
    _id: 'seed-post-1',
    authorHandle: 'GoldenWizard',
    content:
      'Told my boss at the office my Wi-Fi crashed during the 4PM work standup when I was actually already in line for rooftop tacos & margaritas 🌮🤫',
    tag: '#Work',
    categories: ['#Work', '#NightOut'],
    keywords: ['boss', 'office', 'work', 'standup'],
    background: CURATED_GRADIENTS[0],
    location: { type: 'Point', coordinates: [-74.006, 40.7128], label: 'Near You' },
    reactions: { fire: 14, skull: 8, eyes: 5, heart: 3 },
    myReactions: [],
    comments: [],
    commentsCount: 0,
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
    keywords: ['warehouse', 'rave', 'party'],
    background: CURATED_UNSPLASH_IMAGES[2],
    location: { type: 'Point', coordinates: [-73.998, 40.7205], label: 'Near You' },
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
    keywords: ['gym', 'crush', 'bench'],
    background: CURATED_GRADIENTS[1],
    location: { type: 'Point', coordinates: [-74.012, 40.708], label: 'Near You' },
    reactions: { fire: 31, skull: 6, eyes: 4, heart: 18 },
    myReactions: [],
    comments: [],
    commentsCount: 0,
    flagsCount: 0,
    isHidden: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 50).toISOString(),
  },
];

function resolveMobileApiBase(): string {
  const raw =
    process.env.EXPO_PUBLIC_API_URL || 'https://emous.vercel.app/api/v1';
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (trimmed.endsWith('/api/v1')) return trimmed;
  if (trimmed.endsWith('/api')) return `${trimmed}/v1`;
  return `${trimmed}/api/v1`;
}

export const API_BASE_URL = resolveMobileApiBase();
const FALLBACK_API_BASE_URL = API_BASE_URL.includes('vercel.app')
  ? 'https://emous.onrender.com/api/v1'
  : 'https://emous.vercel.app/api/v1';

export const WEB_BASE_URL =
  process.env.EXPO_PUBLIC_WEB_URL || 'https://emous.vercel.app';

let memoryDeviceId = '';
let memoryHandle = '';

async function singleFetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 25000
): Promise<Response> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error('Request timed out. Please try again.'));
    }, timeoutMs);
  });
  try {
    return await Promise.race([
      fetch(url, { ...options, signal: controller.signal }),
      timeoutPromise,
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 25000
): Promise<Response> {
  const method = (options.method || 'GET').toUpperCase();
  const hasAlt = url.startsWith(API_BASE_URL);
  const altUrl = hasAlt ? url.replace(API_BASE_URL, FALLBACK_API_BASE_URL) : '';

  if (method === 'GET' && hasAlt) {
    // For read-only GETs, bypass Android OkHttp cache & race Vercel proxy + Render directly
    const addBust = (u: string) =>
      `${u}${u.includes('?') ? '&' : '?'}_t=${Date.now()}`;
    const getOpts: RequestInit = {
      ...options,
      headers: {
        'Cache-Control': 'no-cache, no-store',
        Pragma: 'no-cache',
        ...(options.headers || {}),
      },
    };
    try {
      return await new Promise<Response>((resolve, reject) => {
        let failures = 0;
        let lastRes: Response | null = null;
        const tryOne = (target: string) => {
          singleFetchWithTimeout(addBust(target), getOpts, timeoutMs)
            .then((res) => {
              if (res.ok) {
                resolve(res);
              } else {
                lastRes = res;
                failures += 1;
                if (failures >= 2) resolve(lastRes);
              }
            })
            .catch((err) => {
              failures += 1;
              if (failures >= 2) {
                if (lastRes) resolve(lastRes);
                else reject(err);
              }
            });
        };
        tryOne(url);
        tryOne(altUrl);
      });
    } catch {
      // Fall through
    }
  }

  try {
    const res = await singleFetchWithTimeout(url, options, Math.min(timeoutMs, 15000));
    if (res.status >= 500 && hasAlt) {
      return await singleFetchWithTimeout(altUrl, options, 35000);
    }
    return res;
  } catch (err) {
    if (hasAlt) {
      return await singleFetchWithTimeout(altUrl, options, 35000);
    }
    throw err;
  }
}

export function getMobileDeviceId(): string {
  if (!memoryDeviceId) {
    memoryDeviceId = `ios-android-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 9)}`;
  }
  return memoryDeviceId;
}

export async function initMobileIdentity(
  savedDeviceId?: string,
  savedHandle?: string
): Promise<UserIdentityDTO> {
  const deviceId = savedDeviceId || getMobileDeviceId();
  memoryDeviceId = deviceId;

  try {
    const res = await fetchWithTimeout(
      `${API_BASE_URL}/identity/init`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-device-id': deviceId,
        },
        body: JSON.stringify({
          deviceId,
          preferredHandle: savedHandle,
        }),
      },
      25000
    );
    if (res.ok) {
      const data: UserIdentityDTO = await res.json();
      memoryHandle = data.handle;
      return data;
    }
  } catch {
    // Offline / timeout fallback
  }

  const handle = savedHandle || memoryHandle || generateRandomHandle(false);
  memoryHandle = handle;
  return {
    deviceId,
    handle,
    inboxLink: `emous.app/ask/${handle}`,
    createdAt: new Date().toISOString(),
  };
}

export async function fetchMobilePosts(params: {
  mode: 'global' | 'near';
  tag?: string;
  lat?: number;
  lng?: number;
}): Promise<PostDTO[]> {
  const deviceId = getMobileDeviceId();
  const query = new URLSearchParams({ mode: params.mode });
  if (params.tag && params.tag !== 'All') {
    query.set('tag', params.tag);
  }
  if (params.mode === 'near' && params.lat !== undefined && params.lng !== undefined) {
    query.set('lat', String(params.lat));
    query.set('lng', String(params.lng));
    query.set('radiusMiles', '5');
  }

  const res = await fetchWithTimeout(
    `${API_BASE_URL}/posts?${query.toString()}`,
    {
      headers: { 'x-device-id': deviceId },
    },
    65000
  );
  if (!res.ok) throw new Error('Failed to fetch feed');
  const data = await res.json();
  return Array.isArray(data.posts) ? data.posts : [];
}

export async function createMobilePost(payload: {
  content: string;
  tag: string;
  background: CardBackground;
  authorHandle: string;
  lat?: number;
  lng?: number;
}): Promise<PostDTO> {
  const deviceId = getMobileDeviceId();
  const res = await fetchWithTimeout(
    `${API_BASE_URL}/posts`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-device-id': deviceId,
      },
      body: JSON.stringify({ ...payload, deviceId }),
    },
    65000
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || 'Could not publish confession card.');
  }
  return data.post;
}

export async function reactMobilePost(
  postId: string,
  type: ReactionType
): Promise<{
  _id: string;
  type: ReactionType;
  action: 'added' | 'removed';
  reactions: ReactionCounts;
  myReactions: ReactionType[];
}> {
  const deviceId = getMobileDeviceId();
  const res = await fetch(`${API_BASE_URL}/posts/${postId}/react`, {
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

export async function flagMobilePost(postId: string): Promise<{
  _id: string;
  flagsCount: number;
  isHidden: boolean;
}> {
  const deviceId = getMobileDeviceId();
  const res = await fetch(`${API_BASE_URL}/posts/${postId}/flag`, {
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

export async function shuffleMobileBackground(
  excludeId?: string
): Promise<CardBackground> {
  try {
    const res = await fetch(
      `${API_BASE_URL}/backgrounds/shuffle?excludeId=${encodeURIComponent(
        excludeId || ''
      )}`
    );
    if (res.ok) {
      const data = await res.json();
      return data.background;
    }
  } catch {
    // Fallback to local pool
  }
  const pool = ALL_BACKGROUNDS.filter((b) => b.id !== excludeId);
  return pool[Math.floor(Math.random() * pool.length)] || CURATED_GRADIENTS[0];
}

export async function fetchMobileInbox(handle: string): Promise<{
  messages: InboxMessageDTO[];
  unreadCount: number;
}> {
  const deviceId = getMobileDeviceId();
  const res = await fetchWithTimeout(
    `${API_BASE_URL}/inbox?handle=${encodeURIComponent(handle)}`,
    {
      headers: { 'x-device-id': deviceId },
    },
    65000
  );
  if (!res.ok) throw new Error('Failed to fetch inbox');
  return res.json();
}

export async function saveMobileInboxReply(
  messageId: string,
  reply: string,
  themeId: string
): Promise<InboxMessageDTO> {
  const res = await fetch(`${API_BASE_URL}/inbox/${messageId}/reply`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reply, themeId }),
  });
  if (!res.ok) throw new Error('Failed to save reply');
  const data = await res.json();
  return data.message;
}

export async function fetchMobileTrending(
  period: '24h' | '7d' | 'all' = 'all'
): Promise<{
  trendingTags: TrendingTagItem[];
  trendingPhrases: TrendingPhraseItem[];
}> {
  const res = await fetchWithTimeout(
    `${API_BASE_URL}/posts/trending?period=${period}`,
    {},
    20000
  );
  if (!res.ok) throw new Error('Failed to load trending');
  return res.json();
}

export async function fetchMobileGameStatus(testerKey?: string): Promise<{
  playsUsedToday: number;
  playsRemaining: number;
  maxPlaysPerDay: number;
  isTester?: boolean;
  leaderboard: GameLeaderboardEntryDTO[];
  lobby: GameLobbyMatchDTO[];
}> {
  const deviceId = getMobileDeviceId();
  const headers: Record<string, string> = { 'x-device-id': deviceId };
  if (testerKey) headers['x-tester-key'] = testerKey;
  const qs = new URLSearchParams({ deviceId });
  if (testerKey) qs.set('testerKey', testerKey);
  const res = await fetchWithTimeout(
    `${API_BASE_URL}/game/status?${qs.toString()}`,
    { headers },
    20000
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to load game status');
  return data;
}

export async function startMobileGame(payload: {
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
  const deviceId = getMobileDeviceId();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-device-id': deviceId,
  };
  if (payload.testerKey) headers['x-tester-key'] = payload.testerKey;
  const res = await fetchWithTimeout(
    `${API_BASE_URL}/game/start`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...payload, deviceId }),
    },
    25000
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Could not start game');
  return data;
}

export async function checkMobileAppUpdate(): Promise<{
  latestMobileVersionCode: number;
  playStoreUrl: string;
} | null> {
  try {
    const res = await fetchWithTimeout(`${API_BASE_URL}/health`, {}, 25000);
    if (!res.ok) return null;
    const data = await res.json();
    if (typeof data.latestMobileVersionCode === 'number') {
      return {
        latestMobileVersionCode: data.latestMobileVersionCode,
        playStoreUrl:
          data.playStoreUrl ||
          'https://play.google.com/store/apps/details?id=app.emous.mobile',
      };
    }
  } catch {
    // Non-fatal
  }
  return null;
}

export async function quitMobileGame(matchId: string): Promise<void> {
  const deviceId = getMobileDeviceId();
  await fetchWithTimeout(
    `${API_BASE_URL}/game/quit`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-device-id': deviceId,
      },
      body: JSON.stringify({ matchId, deviceId }),
    },
    10000
  ).catch(() => {});
}

export async function submitMobileGame(payload: {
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
  const deviceId = getMobileDeviceId();
  const res = await fetchWithTimeout(
    `${API_BASE_URL}/game/submit`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-device-id': deviceId,
      },
      body: JSON.stringify({ ...payload, deviceId }),
    },
    25000
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Could not submit answers');
  return data;
}

export async function pollMobileGameMatch(matchId: string): Promise<{
  status: string;
  winnerHandle?: string;
  wonPrize: boolean;
  winningCode?: string;
}> {
  const deviceId = getMobileDeviceId();
  const res = await fetchWithTimeout(
    `${API_BASE_URL}/game/match/${matchId}?deviceId=${encodeURIComponent(deviceId)}`,
    { headers: { 'x-device-id': deviceId } },
    15000
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to poll match');
  return data;
}
