import { classifyPostTopics, CURATED_GRADIENTS } from '../../../shared';
import { createId, isUsingMongo, localStore, saveLocalStore } from '../db';
import { PostModel } from '../models/Post';

interface RssSource {
  name: string;
  url: string;
  defaultTag: string;
  authorHandle: string;
}

const RSS_SOURCES: RssSource[] = [
  {
    name: 'Google News NG',
    url: 'https://news.google.com/rss?hl=en-NG&gl=NG&ceid=NG:en',
    defaultTag: '#Politics',
    authorHandle: 'NaijaWire',
  },
  {
    name: 'Punch Nigeria',
    url: 'https://punchng.com/feed/',
    defaultTag: '#Politics',
    authorHandle: 'PunchFeed',
  },
  {
    name: 'Nairametrics',
    url: 'https://nairametrics.com/feed/',
    defaultTag: '#Crypto',
    authorHandle: 'NairaBiz',
  },
  {
    name: 'BBC Africa',
    url: 'https://feeds.bbci.co.uk/news/world/africa/rss.xml',
    defaultTag: '#Politics',
    authorHandle: 'AfricaWire',
  },
  {
    name: 'TechCrunch',
    url: 'https://techcrunch.com/feed/',
    defaultTag: '#Crypto',
    authorHandle: 'TechRadar',
  },
  {
    name: 'BBC Sport',
    url: 'https://feeds.bbci.co.uk/sport/rss.xml',
    defaultTag: '#NightOut',
    authorHandle: 'SportPulse',
  },
];

let lastNewsSyncAt = 0;
let isSyncingNews = false;
const NEWS_SYNC_INTERVAL_MS = 15 * 60 * 1000; // 15 minutes

function decodeXmlEntities(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTitlesFromRss(xml: string, limit = 3): string[] {
  const items: string[] = [];
  const itemMatches = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
  for (const item of itemMatches) {
    const titleMatch = item.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (!titleMatch) continue;
    const clean = decodeXmlEntities(titleMatch[1]);
    if (clean.length >= 18 && clean.length <= 220) {
      items.push(clean);
    }
    if (items.length >= limit) break;
  }
  return items;
}

/**
 * Lazily fetches free public RSS feeds at most once every 30 minutes in the background
 * and drops up to 2 fresh, non-duplicate discussion cards into the live feed.
 */
export async function maybeSyncLiveNewsToFeed(force = false): Promise<number> {
  const now = Date.now();
  if (isSyncingNews || (!force && now - lastNewsSyncAt < NEWS_SYNC_INTERVAL_MS)) {
    return 0;
  }
  isSyncingNews = true;
  lastNewsSyncAt = now;
  let added = 0;

  try {
    const candidates: { content: string; source: RssSource }[] = [];

    await Promise.all(
      RSS_SOURCES.map(async (src) => {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 4500);
          const res = await fetch(src.url, {
            signal: controller.signal,
            headers: { 'User-Agent': 'emous-feed-bot/1.0' },
          });
          clearTimeout(timer);
          if (!res.ok) return;
          const xml = await res.text();
          const titles = extractTitlesFromRss(xml, 2);
          for (const t of titles) {
            candidates.push({
              content: `📰 ${src.name}: "${t}" — What's your honest take? 👀`,
              source: src,
            });
          }
        } catch {
          // Ignore single feed failure
        }
      })
    );

    if (candidates.length === 0) return 0;

    for (const item of candidates) {
      if (added >= 5) break;
      const snippet = item.content.slice(0, 60);
      const analyzed = classifyPostTopics(item.content, item.source.defaultTag);
      const bg =
        CURATED_GRADIENTS[Math.floor(Math.random() * CURATED_GRADIENTS.length)];

      if (isUsingMongo()) {
        const exists = await PostModel.exists({
          content: { $regex: snippet.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' },
        });
        if (exists) continue;
        await PostModel.create({
          authorDeviceId: 'system-rss-bot',
          authorHandle: item.source.authorHandle,
          content: item.content.slice(0, 290),
          tag: analyzed.primaryTag,
          tagLower: analyzed.primaryTag.toLowerCase(),
          categories: analyzed.matchedCategories,
          keywords: analyzed.keywords,
          background: bg,
          location: {
            type: 'Point',
            coordinates: [-74.006, 40.7128],
            label: item.source.name,
          },
          reactions: { fire: 0, skull: 0, eyes: 0, heart: 0 },
          reactedBy: { fire: [], skull: [], eyes: [], heart: [] },
          comments: [],
          flagsCount: 0,
          flaggedBy: [],
          isHidden: false,
        });
        added += 1;
      } else {
        const exists = localStore.posts.some((p) =>
          p.content.toLowerCase().includes(snippet.toLowerCase())
        );
        if (exists) continue;
        const nowIso = new Date().toISOString();
        localStore.posts.unshift({
          _id: createId(),
          authorDeviceId: 'system-rss-bot',
          authorHandle: item.source.authorHandle,
          content: item.content.slice(0, 290),
          tag: analyzed.primaryTag,
          tagLower: analyzed.primaryTag.toLowerCase(),
          categories: analyzed.matchedCategories,
          keywords: analyzed.keywords,
          background: bg,
          location: {
            type: 'Point',
            coordinates: [-74.006, 40.7128],
            label: item.source.name,
          },
          reactions: { fire: 0, skull: 0, eyes: 0, heart: 0 },
          reactedBy: { fire: [], skull: [], eyes: [], heart: [] },
          comments: [],
          flagsCount: 0,
          flaggedBy: [],
          isHidden: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
        added += 1;
      }
    }
    if (added > 0 && !isUsingMongo()) {
      saveLocalStore();
    }
    return added;
  } finally {
    isSyncingNews = false;
  }
}
