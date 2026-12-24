import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Modal,
  ImageBackground,
  Share,
  ActivityIndicator,
  Platform,
  Animated,
  Easing,
  KeyboardAvoidingView,
  BackHandler,
  Linking,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import * as Location from 'expo-location';
import * as Sharing from 'expo-sharing';
import ViewShot, { captureRef } from 'react-native-view-shot';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  BRAND,
  COLORS,
  CardBackground,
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
  InboxMessageDTO,
  POPULAR_TAGS,
  PostDTO,
  REACTION_META,
  REACTION_TYPES,
  ReactionType,
  STORY_COLOR_PAIRS,
  TrendingPhraseItem,
  TrendingTagItem,
  UserIdentityDTO,
} from '../shared';
import {
  checkMobileAppUpdate,
  createMobilePost,
  fetchMobileGameStatus,
  fetchMobileInbox,
  fetchMobilePosts,
  fetchMobileTrending,
  flagMobilePost,
  initMobileIdentity,
  MOBILE_SEED_POSTS,
  pollMobileGameMatch,
  quitMobileGame,
  reactMobilePost,
  saveMobileInboxReply,
  shuffleMobileBackground,
  startMobileGame,
  submitMobileGame,
} from './src/api';

const DEVICE_ID_STORAGE_KEY = '@emous_device_id_v1';
const HANDLE_STORAGE_KEY = '@emous_handle_v1';
const POSTS_CACHE_KEY = '@emous_posts_cache_v1';
const INBOX_CACHE_KEY = '@emous_inbox_cache_v1';
const REACTIONS_CACHE_KEY = '@emous_reactions_cache_v1';
const LOCAL_MOBILE_VERSION_CODE = 17;

export default function App() {
  // Navigation Tab ('feed' | 'trending' | 'game' | 'inbox')
  const [activeTab, setActiveTab] = useState<'feed' | 'trending' | 'game' | 'inbox'>('feed');
  const [tabHistory, setTabHistory] = useState<Array<'feed' | 'trending' | 'game' | 'inbox'>>([]);

  const navigateTab = useCallback(
    (next: 'feed' | 'trending' | 'game' | 'inbox') => {
      if (next === activeTab) return;
      setTabHistory((prev) => [...prev.slice(-8), activeTab]);
      setActiveTab(next);
    },
    [activeTab]
  );

  // Zero-Friction Identity
  const [identity, setIdentity] = useState<UserIdentityDTO | null>(null);
  const [useDemoGoldenWizard, setUseDemoGoldenWizard] = useState(false);

  // Screen 1: Feed State
  const [feedMode, setFeedMode] = useState<'global' | 'near'>('global');
  const [selectedTag, setSelectedTag] = useState<string>('All');
  const [posts, setPosts] = useState<PostDTO[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: 40.7128,
    lng: -74.006,
  });

  // Composer Modal + 🎲 Card Shuffler
  const [composerVisible, setComposerVisible] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [draftTag, setDraftTag] = useState<string>(POPULAR_TAGS[0]);
  const [draftBg, setDraftBg] = useState<CardBackground>(CURATED_GRADIENTS[0]);
  const [isPublishing, setIsPublishing] = useState(false);

  // Screen 2 & 4: Inbox + 9:16 Story Share Generator
  const [inboxMessages, setInboxMessages] = useState<InboxMessageDTO[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [copiedBanner, setCopiedBanner] = useState(false);
  const [activeStoryItem, setActiveStoryItem] =
    useState<InboxMessageDTO | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [storyThemeId, setStoryThemeId] = useState<string>('story-pink-lime');
  const storyViewShotRef = useRef<View>(null);

  const handleGoBack = useCallback(() => {
    if (composerVisible) {
      setComposerVisible(false);
      return true;
    }
    if (activeStoryItem) {
      setActiveStoryItem(null);
      return true;
    }
    if (tabHistory.length > 0) {
      const prev = tabHistory[tabHistory.length - 1];
      setTabHistory((h) => h.slice(0, -1));
      setActiveTab(prev);
      return true;
    }
    if (activeTab !== 'feed') {
      setActiveTab('feed');
      return true;
    }
    if (selectedTag !== 'All') {
      setSelectedTag('All');
      return true;
    }
    return false;
  }, [composerVisible, activeStoryItem, tabHistory, activeTab, selectedTag]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', handleGoBack);
    return () => sub.remove();
  }, [handleGoBack]);

  // Trending State
  const [trendingPeriod, setTrendingPeriod] = useState<'24h' | '7d' | 'all'>('all');
  const [trendingTags, setTrendingTags] = useState<TrendingTagItem[]>([]);
  const [trendingPhrases, setTrendingPhrases] = useState<TrendingPhraseItem[]>([]);
  const [loadingTrending, setLoadingTrending] = useState(false);

  // ₦1,000 Trivia Game State
  const [gameTopic, setGameTopic] = useState<GameTopic>('Mixed Hardcore');
  const [gameThemeSong, setGameThemeSong] = useState<GameThemeSongId>('afro_bounce');
  const [gameMusicEnabled, setGameMusicEnabled] = useState(true);
  const [gamePickerMode, setGamePickerMode] = useState<'topic' | 'song' | null>(null);
  const [playsRemaining, setPlaysRemaining] = useState<number>(GAME_MAX_PLAYS_PER_DAY);
  const [leaderboard, setLeaderboard] = useState<GameLeaderboardEntryDTO[]>([]);
  const [openLobby, setOpenLobby] = useState<GameLobbyMatchDTO[]>([]);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [loadingGame, setLoadingGame] = useState(false);
  const [confirmQuitGame, setConfirmQuitGame] = useState(false);
  const [testerKey, setTesterKey] = useState('');
  const [testerInput, setTesterInput] = useState('');
  const [isTesterUnlocked, setIsTesterUnlocked] = useState(false);
  const [showHiddenTesterInput, setShowHiddenTesterInput] = useState(false);
  const [testerTapCount, setTesterTapCount] = useState(0);
  const [updateBanner, setUpdateBanner] = useState<{
    latestCode: number;
    url: string;
  } | null>(null);
  const [pendingInviteMatch, setPendingInviteMatch] = useState<{
    matchId: string;
    inviteCode: string;
    mode: GameMode;
    topic: string;
    questions: GameQuestionPublicDTO[];
  } | null>(null);

  // Active Quiz Session State
  const [activeMatch, setActiveMatch] = useState<{
    matchId: string;
    inviteCode: string;
    mode: GameMode;
    topic: string;
    questions: GameQuestionPublicDTO[];
  } | null>(null);
  const [qIndex, setQIndex] = useState(0);
  const [qTimer, setQTimer] = useState(GAME_SECONDS_PER_QUESTION);
  const [answers, setAnswers] = useState<number[]>([]);
  const quizStartMsRef = useRef<number>(0);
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

  // Continuous Tag Ticker Animation & Expanded Action Pill state for Mobile
  const marqueeAnim = useRef(new Animated.Value(0)).current;
  const [activeActionKey, setActiveActionKey] = useState<string | null>(null);

  // Non-blocking neo-brutalist floating popup toast
  const [banner, setBanner] = useState<{
    title: string;
    message: string;
    tone: 'lime' | 'pink' | 'yellow';
  } | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showBanner = useCallback(
    (
      title: string,
      message: string,
      tone: 'lime' | 'pink' | 'yellow' = 'lime'
    ) => {
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
      setBanner({ title, message, tone });
      bannerTimerRef.current = setTimeout(() => {
        setBanner(null);
      }, 3600);
    },
    []
  );

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(marqueeAnim, {
        toValue: -680,
        duration: 18000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [marqueeAnim]);

  const currentHandle = useDemoGoldenWizard
    ? 'GoldenWizard'
    : identity?.handle || 'GoldenWizard';

  // Initialize Zero-Friction Identity from AsyncStorage + Unified API
  useEffect(() => {
    (async () => {
      const savedDeviceId =
        (await AsyncStorage.getItem(DEVICE_ID_STORAGE_KEY)) || undefined;
      const savedHandle =
        (await AsyncStorage.getItem(HANDLE_STORAGE_KEY)) || undefined;
      const user = await initMobileIdentity(savedDeviceId, savedHandle);
      await AsyncStorage.setItem(DEVICE_ID_STORAGE_KEY, user.deviceId);
      await AsyncStorage.setItem(HANDLE_STORAGE_KEY, user.handle);
      setIdentity(user);
    })();
  }, []);

  // Load Feed (with instant AsyncStorage cache + live refresh)
  const loadFeed = useCallback(async () => {
    setFeedError(null);
    let hasCached = false;
    try {
      const cached = await AsyncStorage.getItem(POSTS_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          hasCached = true;
          setPosts((prev) => (prev.length === 0 ? parsed : prev));
          setLoadingFeed(false);
        }
      }
    } catch {
      // Ignore cache read error
    }

    if (!hasCached) {
      setLoadingFeed(true);
    }

    try {
      let list = await fetchMobilePosts({
        mode: feedMode,
        tag: selectedTag,
        lat: coords.lat,
        lng: coords.lng,
      });

      // Auto-sync any locally saved mobile drafts (local-*) to the cloud so Web sees them too
      try {
        const rawCache = await AsyncStorage.getItem(POSTS_CACHE_KEY);
        const cachedArr: PostDTO[] = rawCache ? JSON.parse(rawCache) : [];
        const unsynced = cachedArr.filter((p) => String(p._id).startsWith('local-'));
        if (unsynced.length > 0) {
          const existingContents = new Set(
            list.map((p) => p.content.trim().toLowerCase())
          );
          for (const lp of unsynced) {
            if (!existingContents.has(lp.content.trim().toLowerCase())) {
              try {
                const synced = await createMobilePost({
                  content: lp.content,
                  tag: lp.tag,
                  background: lp.background,
                  authorHandle: lp.authorHandle,
                  lat: lp.location?.coordinates?.[1],
                  lng: lp.location?.coordinates?.[0],
                });
                list = [synced, ...list];
              } catch {
                // Retry on next sync
              }
            }
          }
        }
      } catch {}
      const rawRx = await AsyncStorage.getItem(REACTIONS_CACHE_KEY);
      const rxCache = rawRx ? JSON.parse(rawRx) : {};
      const merged = list
        .map((p) => {
          const entry = rxCache[p._id];
          return entry
            ? {
                ...p,
                reactions: entry.reactions || p.reactions,
                myReactions: entry.myReactions || p.myReactions,
              }
            : p;
        })
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      setPosts(merged);
      if (selectedTag === 'All') {
        await AsyncStorage.setItem(
          POSTS_CACHE_KEY,
          JSON.stringify(merged.slice(0, 60))
        );
      }
    } catch {
      if (!hasCached) {
        setPosts(MOBILE_SEED_POSTS);
        showBanner(
          'Offline Preview 📴',
          'Showing starter cards while server wakes up. Tap Feed to refresh.',
          'yellow'
        );
      }
    } finally {
      setLoadingFeed(false);
    }
  }, [feedMode, selectedTag, coords, showBanner]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  // Load Inbox (with AsyncStorage persistence & 8s real-time polling)
  const loadInbox = useCallback(async () => {
    const inboxKey = `${INBOX_CACHE_KEY}_${currentHandle.toLowerCase()}`;
    try {
      const res = await fetchMobileInbox(currentHandle);
      setInboxMessages(res.messages);
      setUnreadCount(res.unreadCount);
      await AsyncStorage.setItem(
        inboxKey,
        JSON.stringify(res.messages.slice(0, 80))
      );
    } catch {
      const cached = await AsyncStorage.getItem(inboxKey);
      if (cached) {
        setInboxMessages(JSON.parse(cached));
      }
    }
  }, [currentHandle]);

  useEffect(() => {
    loadInbox();
    const timer = setInterval(() => {
      loadInbox();
    }, 8000);
    const feedTimer = setInterval(() => {
      if (!composerVisible && !activeStoryItem) {
        loadFeed();
      }
    }, 10000);
    return () => {
      clearInterval(timer);
      clearInterval(feedTimer);
    };
  }, [loadInbox, loadFeed, composerVisible, activeStoryItem]);

  // Toggle "Near Me" (requests 5-mile radius GPS via expo-location)
  const handleToggleNearMe = async () => {
    setFeedMode('near');
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({});
        setCoords({
          lat: loc.coords.latitude,
          lng: loc.coords.longitude,
        });
      }
    } catch {
      // Uses default downtown coordinates if simulator doesn't provide GPS
    }
  };

  // 🎲 Card Shuffler
  const handleDiceShuffle = async () => {
    const nextBg = await shuffleMobileBackground(draftBg.id);
    setDraftBg(nextBg);
  };

  // Publish Visual Card Post
  const handlePublishPost = async () => {
    if (isPublishing) return;
    if (!draftText.trim()) {
      showBanner('Empty Card', 'Type a confession before dropping your card.', 'yellow');
      return;
    }
    setIsPublishing(true);
    try {
      const created = await createMobilePost({
        content: draftText.trim(),
        tag: draftTag,
        background: draftBg,
        authorHandle: currentHandle,
        lat: coords.lat,
        lng: coords.lng,
      });
      setPosts((prev) => {
        const next = [created, ...prev];
        AsyncStorage.setItem(POSTS_CACHE_KEY, JSON.stringify(next.slice(0, 60))).catch(() => {});
        return next;
      });
      setFeedError(null);
      setDraftText('');
      setComposerVisible(false);
      setActiveTab('feed');
      showBanner('Card Dropped 🚀', 'Your anonymous confession is live on the feed.', 'lime');
    } catch (err: any) {
      const msg = String(err?.message || '');
      const isNetworkIssue =
        !msg ||
        msg.toLowerCase().includes('timed out') ||
        msg.toLowerCase().includes('network request failed') ||
        msg.toLowerCase().includes('failed to fetch');

      if (isNetworkIssue) {
        const localPost: PostDTO = {
          _id: `local-${Date.now()}`,
          authorHandle: currentHandle,
          content: draftText.trim(),
          tag: draftTag,
          categories: [draftTag],
          keywords: [],
          background: draftBg,
          location: {
            type: 'Point',
            coordinates: [coords.lng, coords.lat],
            label: 'Near You',
          },
          reactions: { fire: 0, skull: 0, eyes: 0, heart: 0 },
          myReactions: [],
          comments: [],
          commentsCount: 0,
          flagsCount: 0,
          isHidden: false,
          createdAt: new Date().toISOString(),
        };
        setPosts((prev) => {
          const next = [localPost, ...prev];
          AsyncStorage.setItem(POSTS_CACHE_KEY, JSON.stringify(next.slice(0, 60))).catch(() => {});
          return next;
        });
        setDraftText('');
        setComposerVisible(false);
        setActiveTab('feed');
        showBanner(
          'Saved Locally 📴',
          'Server unreachable right now — card added to your feed.',
          'yellow'
        );
      } else {
        showBanner('Could Not Drop Card', msg, 'pink');
      }
    } finally {
      setIsPublishing(false);
    }
  };

  // Flag / Report Post (3 flags = Auto-Hide)
  const handleReportPost = async (postId: string) => {
    try {
      const res = await flagMobilePost(postId);
      if (res.isHidden) {
        setPosts((prev) => prev.filter((p) => p._id !== postId));
        showBanner(
          'Auto-Hidden 🛡️',
          'This post reached 3 community flags and has been removed.',
          'yellow'
        );
      } else {
        setPosts((prev) =>
          prev.map((p) =>
            p._id === postId ? { ...p, flagsCount: res.flagsCount } : p
          )
        );
        showBanner(
          'Reported 🚩',
          `Flag recorded (${res.flagsCount}/3 flags to auto-hide).`,
          'yellow'
        );
      }
    } catch {
      showBanner('Error', 'Failed to report post.', 'pink');
    }
  };

  // Screen 2: Copy Inbox Link with 1 tap
  const handleCopyInboxLink = async () => {
    const url = `https://${BRAND.domain}/ask/${currentHandle}`;
    await Clipboard.setStringAsync(url);
    setCopiedBanner(true);
    setTimeout(() => setCopiedBanner(false), 2500);
  };

  // Screen 4: Capture 9:16 Story Card & Share to IG/Snapchat Stories
  const handleExportAndShareStory = async () => {
    if (!activeStoryItem) return;
    const finalReply = replyDraft.trim() || '🤫🔥';

    try {
      const updated = await saveMobileInboxReply(
        activeStoryItem._id,
        finalReply,
        storyThemeId
      );
      setInboxMessages((prev) =>
        prev.map((m) => (m._id === updated._id ? updated : m))
      );

      if (storyViewShotRef.current) {
        const uri = await captureRef(storyViewShotRef, {
          format: 'png',
          quality: 1,
          width: 1080,
          height: 1920,
        });
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(uri, {
            mimeType: 'image/png',
            dialogTitle: 'Share 9:16 Story Reply to Instagram or Snapchat',
          });
          return;
        }
      }

      await Share.share({
        message: `Q: "${activeStoryItem.question}"\nA: "${finalReply}"\nAsk me anonymously: https://${BRAND.domain}/ask/${currentHandle}`,
      });
    } catch {
      showBanner('Saved!', 'Reply saved to your 9:16 Story Card.', 'lime');
    }
  };

  const activeStoryPair =
    STORY_COLOR_PAIRS.find((t) => t.id === storyThemeId) ||
    STORY_COLOR_PAIRS[0];

  // Check for Play Store App Updates on launch
  useEffect(() => {
    (async () => {
      const info = await checkMobileAppUpdate();
      if (info && info.latestMobileVersionCode > LOCAL_MOBILE_VERSION_CODE) {
        setUpdateBanner({
          latestCode: info.latestMobileVersionCode,
          url: info.playStoreUrl,
        });
      }
    })();
  }, []);

  // Load Trending Radar
  const loadTrending = useCallback(async () => {
    setLoadingTrending(true);
    try {
      const res = await fetchMobileTrending(trendingPeriod);
      setTrendingTags(res.trendingTags || []);
      setTrendingPhrases(res.trendingPhrases || []);
    } catch {
      showBanner('Trends Unavailable', 'Could not refresh trending topics.', 'yellow');
    } finally {
      setLoadingTrending(false);
    }
  }, [trendingPeriod, showBanner]);

  useEffect(() => {
    if (activeTab === 'trending') {
      loadTrending();
    }
  }, [activeTab, loadTrending]);

  // Load Game Status & Leaderboard
  const loadGameStatus = useCallback(async (overrideKey?: string) => {
    try {
      const saved =
        overrideKey ??
        (testerKey || (await AsyncStorage.getItem('@emous_tester_key')) || '');
      if (saved && !testerKey) setTesterKey(saved);
      const data = await fetchMobileGameStatus(saved || undefined);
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
    if (activeTab === 'game') {
      loadGameStatus();
    }
  }, [activeTab, loadGameStatus]);

  const finishQuiz = useCallback(
    async (matchId: string, finalAnswers: number[]) => {
      const elapsed = Math.max(1000, Date.now() - quizStartMsRef.current);
      setLoadingGame(true);
      try {
        const res = await submitMobileGame({
          matchId,
          answers: finalAnswers,
          totalTimeMs: elapsed,
        });
        setActiveMatch(null);
        setGameResult(res);
        loadGameStatus();
        if (res.wonPrize) {
          showBanner(
            '🏆 YOU WON ₦1,000!',
            `Winning Code: ${res.winningCode}`,
            'lime'
          );
        }
      } catch (err: any) {
        showBanner('Submit Error', err?.message || 'Could not submit answers.', 'pink');
        setActiveMatch(null);
      } finally {
        setLoadingGame(false);
      }
    },
    [loadGameStatus, showBanner]
  );

  const handleSelectAnswer = useCallback(
    (choiceIdx: number) => {
      if (!activeMatch) return;
      const nextAnswers = [...answers, choiceIdx];
      if (qIndex + 1 < activeMatch.questions.length) {
        setAnswers(nextAnswers);
        setQIndex(qIndex + 1);
        setQTimer(GAME_SECONDS_PER_QUESTION);
      } else {
        finishQuiz(activeMatch.matchId, nextAnswers);
      }
    },
    [activeMatch, answers, qIndex, finishQuiz]
  );

  // 10-second per-question countdown timer
  useEffect(() => {
    if (!activeMatch) return;
    if (qTimer <= 0) {
      handleSelectAnswer(-1);
      return;
    }
    const t = setTimeout(() => setQTimer((prev) => prev - 1), 1000);
    return () => clearTimeout(t);
  }, [activeMatch, qTimer, handleSelectAnswer]);

  const handleStartGame = async (
    mode: GameMode,
    action: 'create' | 'automatch' | 'join' = 'create',
    inviteCode?: string
  ) => {
    if (loadingGame) return;
    setLoadingGame(true);
    setGameResult(null);
    try {
      const saved =
        testerKey || (await AsyncStorage.getItem('@emous_tester_key')) || '';
      const res = await startMobileGame({
        handle: currentHandle,
        mode,
        topic: gameTopic,
        action,
        inviteCode,
        testerKey: saved || undefined,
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
        setPendingInviteMatch(matchPayload);
        loadGameStatus();
      } else {
        setPendingInviteMatch(null);
        setActiveMatch(matchPayload);
        setAnswers([]);
        setQIndex(0);
        setQTimer(res.secondsPerQuestion || GAME_SECONDS_PER_QUESTION);
        quizStartMsRef.current = Date.now();
      }
    } catch (err: any) {
      showBanner('Cannot Start Game', err?.message || 'Try again later.', 'pink');
    } finally {
      setLoadingGame(false);
    }
  };

  const handleConfirmQuitMobileGame = async () => {
    if (!activeMatch) return;
    const matchId = activeMatch.matchId;
    setActiveMatch(null);
    setConfirmQuitGame(false);
    await quitMobileGame(matchId);
    loadGameStatus();
    showBanner('Forfeited', 'Round cancelled (counts toward 2/day limit).', 'yellow');
  };

  const handleCheckOpponent = async () => {
    if (!gameResult) return;
    try {
      const res = await pollMobileGameMatch(gameResult.matchId);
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
        loadGameStatus();
      } else {
        showBanner('Still Waiting', 'Opponent has not finished yet.', 'yellow');
      }
    } catch {
      showBanner('Error', 'Could not check match status.', 'pink');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />

      {/* ===================================================================
          TOP STREETWEAR BRAND HEADER & DUAL SCREEN NAVIGATION
         =================================================================== */}
      <View style={styles.header}>
        <View style={styles.brandBadge}>
          {(activeTab !== 'feed' || selectedTag !== 'All') && (
            <TouchableOpacity
              onPress={handleGoBack}
              style={styles.headerBackBtn}
            >
              <Text style={styles.headerBackText}>← Back</Text>
            </TouchableOpacity>
          )}
          <Text style={styles.brandLogoText}>emous</Text>
          <View style={styles.handlePill}>
            <Text style={styles.handlePillText}>@{currentHandle}</Text>
          </View>
        </View>

        <View style={styles.navTabs}>
          <TouchableOpacity
            onPress={() => {
              setSelectedTag('All');
              setActiveTab('feed');
              loadFeed();
            }}
            style={[
              styles.navTabBtn,
              activeTab === 'feed' && styles.navTabActivePink,
            ]}
          >
            <Text
              style={[
                styles.navTabText,
                activeTab === 'feed' && { color: '#FFFFFF' },
              ]}
            >
              🔄 Refresh
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {updateBanner && (
        <View
          style={{
            backgroundColor: COLORS.accentYellow,
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderBottomWidth: 3,
            borderBottomColor: '#000',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <Text
            style={{
              color: '#0D0D11',
              fontWeight: '900',
              fontSize: 12,
              flex: 1,
            }}
          >
            🚀 New emous update available! Update for latest features.
          </Text>
          <TouchableOpacity
            onPress={() => Linking.openURL(updateBanner.url)}
            style={{
              backgroundColor: COLORS.accentPink,
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 10,
              borderWidth: 2,
              borderColor: '#000',
            }}
          >
            <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 11 }}>
              UPDATE
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setUpdateBanner(null)}>
            <Text style={{ color: '#0D0D11', fontWeight: '900', fontSize: 15 }}>
              ✕
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ===================================================================
          SCREEN 1: THE APP HOME FEED (GLOBAL TAGS & 5-MILE NEAR ME)
         =================================================================== */}
      {activeTab === 'feed' && (
        <View style={{ flex: 1 }}>
          {/* Dual-Feed Toggle Switch ("Dare to Speak!" vs "Near Me") */}
          <View style={styles.feedToggleContainer}>
            <TouchableOpacity
              onPress={() => setFeedMode('global')}
              style={[
                styles.feedToggleBtn,
                feedMode === 'global' && styles.feedToggleActiveLime,
              ]}
            >
              <Text
                style={[
                  styles.feedToggleText,
                  feedMode === 'global' && { color: COLORS.textDark },
                ]}
              >
                🔥 DARE TO SPEAK!
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleToggleNearMe}
              style={[
                styles.feedToggleBtn,
                feedMode === 'near' && styles.feedToggleActivePink,
              ]}
            >
              <Text
                style={[
                  styles.feedToggleText,
                  feedMode === 'near' && { color: '#FFFFFF' },
                ]}
              >
                📍 NEAR ME (5 MI)
              </Text>
            </TouchableOpacity>
          </View>

          {/* Scrollable Visual Feed Cards */}
          {loadingFeed ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={COLORS.accentLime} />
              <Text style={styles.loadingText}>Loading confessions...</Text>
            </View>
          ) : posts.length === 0 ? (
            <View style={styles.centerBox}>
              <Text style={styles.emptyTitle}>
                {feedError ? 'Connection Issue' : 'No Confessions Yet'}
              </Text>
              <Text style={styles.emptySubtitle}>
                {feedError || 'Be the first to drop an anonymous card!'}
              </Text>
              <TouchableOpacity
                onPress={loadFeed}
                style={styles.retryBtn}
              >
                <Text style={styles.retryBtnText}>🔄 RETRY</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <ScrollView contentContainerStyle={styles.feedList}>
              {posts.map((post) => {
                const isImg = post.background?.type === 'image';
                const colors = (post.background?.colors || [
                  '#FF1E8E',
                  '#7928CA',
                ]) as [string, string, ...string[]];

                const CardInner = (
                  <View style={styles.visualCardContent}>
                    <View style={styles.cardTopRow}>
                      <View style={styles.authorBadge}>
                        <Text style={styles.authorBadgeText}>
                          {['naijawire', 'punchfeed', 'nairabiz', 'africawire', 'techradar', 'sportpulse'].includes(
                            (post.authorHandle || '').toLowerCase()
                          ) || post.content?.startsWith('📰 ')
                            ? `📰 LIVE NEWS • ${post.authorHandle}`
                            : `🎭 @${post.authorHandle}`}
                        </Text>
                      </View>
                      <View style={styles.timestampBadge}>
                        <Text style={styles.timestampText}>
                          {post.distanceMiles !== undefined
                            ? `📍 ${post.distanceMiles} mi`
                            : post.location?.label || 'LIVE'}
                        </Text>
                      </View>
                    </View>

                    <Text
                      style={[
                        styles.postBodyText,
                        {
                          color: isImg
                            ? '#FFFFFF'
                            : post.background?.textColor || '#FFFFFF',
                        },
                      ]}
                    >
                      “{post.content}”
                    </Text>

                    {/* Phase 4: Emoji Reactions Row (🔥, 💀, 👀, ❤️) */}
                    <View
                      style={{
                        flexDirection: 'row',
                        gap: 6,
                        marginBottom: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      {REACTION_TYPES.map((type: ReactionType) => {
                        const meta = REACTION_META[type];
                        const count = post.reactions?.[type] ?? 0;
                        const active = post.myReactions?.[0] === type;
                        return (
                          <TouchableOpacity
                            key={type}
                            onPress={async () => {
                              // 1. Optimistic instant toggle enforcing strictly 1 reaction per user per post
                              setPosts((prev) =>
                                prev.map((p) => {
                                  if (p._id !== post._id) return p;
                                  const nextRx = {
                                    ...(p.reactions || {
                                      fire: 0,
                                      skull: 0,
                                      eyes: 0,
                                      heart: 0,
                                    }),
                                  };
                                  const currentMy = Array.isArray(p.myReactions)
                                    ? [...p.myReactions]
                                    : [];
                                  const alreadyHadThis =
                                    currentMy.includes(type);

                                  for (const prevType of currentMy) {
                                    nextRx[prevType] = Math.max(
                                      0,
                                      (nextRx[prevType] || 1) - 1
                                    );
                                  }

                                  let nextMy: ReactionType[] = [];
                                  if (!alreadyHadThis) {
                                    nextRx[type] = (nextRx[type] || 0) + 1;
                                    nextMy = [type];
                                  }

                                  AsyncStorage.getItem(REACTIONS_CACHE_KEY)
                                    .then((raw) => {
                                      const cache = raw ? JSON.parse(raw) : {};
                                      cache[post._id] = {
                                        reactions: nextRx,
                                        myReactions: nextMy,
                                      };
                                      return AsyncStorage.setItem(
                                        REACTIONS_CACHE_KEY,
                                        JSON.stringify(cache)
                                      );
                                    })
                                    .catch(() => {});
                                  return {
                                    ...p,
                                    reactions: nextRx,
                                    myReactions: nextMy,
                                  };
                                })
                              );
                              // 2. Sync to live Render API
                              try {
                                const res = await reactMobilePost(
                                  post._id,
                                  type
                                );
                                setPosts((prev) =>
                                  prev.map((p) =>
                                    p._id === post._id
                                      ? {
                                          ...p,
                                          reactions: res.reactions,
                                          myReactions: (
                                            res.myReactions || []
                                          ).slice(0, 1),
                                        }
                                      : p
                                  )
                                );
                              } catch {}
                            }}
                            style={[
                              styles.reportFlagBtn,
                              {
                                backgroundColor: active
                                  ? COLORS.accentYellow
                                  : 'rgba(0,0,0,0.8)',
                                paddingHorizontal: 9,
                                paddingVertical: 4,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.reportFlagText,
                                { color: active ? '#0D0D11' : '#FFFFFF' },
                              ]}
                            >
                              {meta.emoji} {count}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <View style={styles.cardBottomRow}>
                      {/* Icon-only Tag Pill (expands label on press/hover) */}
                      <TouchableOpacity
                        onPress={() => {
                          const key = `tag-${post._id}`;
                          setActiveActionKey((prev) =>
                            prev === key ? null : key
                          );
                          setSelectedTag(post.tag);
                        }}
                        style={[
                          styles.solidTagBadge,
                          {
                            backgroundColor:
                              post.background?.badgeBg || COLORS.accentLime,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.solidTagText,
                            {
                              color:
                                post.background?.badgeText || COLORS.textDark,
                            },
                          ]}
                        >
                          #
                          {activeActionKey === `tag-${post._id}`
                            ? ` ${post.tag.replace(/^#/, '')}`
                            : ''}
                        </Text>
                      </TouchableOpacity>

                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        {/* Icon-only Ask Secret Pill */}
                        <TouchableOpacity
                          onPress={() => {
                            const key = `ask-${post._id}`;
                            if (activeActionKey !== key) {
                              setActiveActionKey(key);
                            } else {
                              setActiveTab('inbox');
                            }
                          }}
                          style={[
                            styles.reportFlagBtn,
                            { backgroundColor: '#FFFFFF' },
                          ]}
                        >
                          <Text
                            style={[styles.reportFlagText, { color: '#0D0D11' }]}
                          >
                            💬
                            {activeActionKey === `ask-${post._id}`
                              ? ' Ask Secret'
                              : ''}
                          </Text>
                        </TouchableOpacity>

                        {/* Icon-only Report Flag Pill */}
                        <TouchableOpacity
                          onPress={() => {
                            const key = `flag-${post._id}`;
                            setActiveActionKey(key);
                            handleReportPost(post._id);
                          }}
                          style={styles.reportFlagBtn}
                        >
                          <Text style={styles.reportFlagText}>
                            🚩
                            {activeActionKey === `flag-${post._id}` ||
                            post.flagsCount > 0
                              ? ` ${
                                  post.flagsCount > 0
                                    ? `Report (${post.flagsCount}/3)`
                                    : 'Report'
                                }`
                              : ''}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );

                return (
                  <View key={post._id} style={styles.visualCardWrapper}>
                    {isImg ? (
                      <ImageBackground
                        source={{ uri: post.background.value }}
                        style={styles.visualCardBg}
                        imageStyle={{ borderRadius: 22 }}
                      >
                        <View style={styles.imageDarkOverlay}>{CardInner}</View>
                      </ImageBackground>
                    ) : (
                      <LinearGradient
                        colors={colors}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.visualCardBg}
                      >
                        {CardInner}
                      </LinearGradient>
                    )}
                  </View>
                );
              })}
            </ScrollView>
          )}
        </View>
      )}

      {/* ===================================================================
          SCREEN 2: "GET YOUR LINK" DASHBOARD & SECRET NOTES INBOX
         =================================================================== */}
      {activeTab === 'inbox' && (
        <ScrollView contentContainerStyle={styles.inboxContainer}>
          {/* Bright Streetwear Hook Banner */}
          <View style={styles.inboxHookBanner}>
            <Text style={styles.inboxHookKicker}>
              VIRAL WEB-TO-MOBILE LOOP • AUTO-BURNS IN 30 DAYS
            </Text>
            <Text style={styles.inboxHookTitle}>{BRAND.inboxHook}</Text>

            <View style={styles.linkDisplayBox}>
              <Text style={styles.linkDisplayText} numberOfLines={1}>
                {BRAND.domain}/ask/{currentHandle}
              </Text>
            </View>

            <TouchableOpacity
              onPress={handleCopyInboxLink}
              style={styles.copyGiantButton}
            >
              <Text style={styles.copyGiantButtonText}>
                {copiedBanner
                  ? '✅ LINK COPIED TO CLIPBOARD!'
                  : '🔗 COPY MY INBOX LINK'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setUseDemoGoldenWizard((prev) => !prev)}
              style={styles.switchDemoBtn}
            >
              <Text style={styles.switchDemoBtnText}>
                {useDemoGoldenWizard
                  ? 'Switch Back to My Auto-Handle'
                  : '🧙‍♂️ Preview @GoldenWizard Demo Inbox'}
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionHeaderTitle}>
            🕵️ SECRET NOTES ({inboxMessages.length})
          </Text>

          {inboxMessages.map((msg) => {
            const pair =
              STORY_COLOR_PAIRS.find((t) => t.id === msg.themeId) ||
              STORY_COLOR_PAIRS[0];
            return (
              <View key={msg._id} style={styles.secretNoteCard}>
                <View style={styles.secretNoteHeader}>
                  <View
                    style={[
                      styles.unreadBadge,
                      {
                        backgroundColor: msg.isRead
                          ? COLORS.accentYellow
                          : COLORS.accentPink,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.unreadBadgeText,
                        { color: msg.isRead ? '#0D0D11' : '#FFFFFF' },
                      ]}
                    >
                      {msg.isRead ? 'OPENED NOTE' : '🔥 NEW SECRET'}
                    </Text>
                  </View>
                  <Text style={styles.burnTimerText}>🔥 30d Auto-Burn</Text>
                </View>

                <View
                  style={[
                    styles.questionHighlightBox,
                    { backgroundColor: pair.topCardBg },
                  ]}
                >
                  <Text
                    style={[
                      styles.questionHighlightText,
                      { color: pair.topCardText },
                    ]}
                  >
                    “{msg.question}”
                  </Text>
                </View>

                {msg.reply ? (
                  <View
                    style={[
                      styles.replyPreviewBox,
                      { backgroundColor: pair.bottomCardBg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.replyPreviewText,
                        { color: pair.bottomCardText },
                      ]}
                    >
                      Reply: {msg.reply}
                    </Text>
                  </View>
                ) : null}

                <TouchableOpacity
                  onPress={() => {
                    setActiveStoryItem(msg);
                    setReplyDraft(msg.reply || '');
                    setStoryThemeId(msg.themeId || 'story-pink-lime');
                  }}
                  style={styles.shareReplyBtn}
                >
                  <Text style={styles.shareReplyBtnText}>
                    📸 {msg.reply ? 'SHARE 9:16 STORY CARD' : 'REPLY & SHARE STORY'}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </ScrollView>
      )}

      {/* ===================================================================
          SCREEN 3: 📈 TRENDING RADAR
         =================================================================== */}
      {activeTab === 'trending' && (
        <ScrollView contentContainerStyle={styles.inboxContainer}>
          <View style={styles.trendingBanner}>
            <Text style={styles.inboxHookKicker}>LIVE TOPIC RADAR</Text>
            <Text style={styles.inboxHookTitle}>📈 Trending Now</Text>
            <View style={styles.periodRow}>
              {(['24h', '7d', 'all'] as const).map((p) => (
                <TouchableOpacity
                  key={p}
                  onPress={() => setTrendingPeriod(p)}
                  style={[
                    styles.periodPill,
                    trendingPeriod === p && { backgroundColor: COLORS.accentPink },
                  ]}
                >
                  <Text
                    style={[
                      styles.periodPillText,
                      trendingPeriod === p && { color: '#FFFFFF' },
                    ]}
                  >
                    {p.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {loadingTrending ? (
            <ActivityIndicator size="large" color={COLORS.accentLime} style={{ marginTop: 24 }} />
          ) : (
            <>
              <Text style={styles.sectionHeaderTitle}>🔥 HOT HASHTAGS</Text>
              <View style={styles.trendGrid}>
                {trendingTags.map((t) => (
                  <TouchableOpacity
                    key={t.tag}
                    onPress={() => {
                      setSelectedTag(t.tag);
                      navigateTab('feed');
                    }}
                    style={styles.trendTagCard}
                  >
                    <Text style={styles.trendTagTitle}>{t.tag}</Text>
                    <Text style={styles.trendTagMeta}>
                      {t.count} posts • {t.reactionsCount} reactions
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {trendingPhrases.length > 0 && (
                <>
                  <Text style={[styles.sectionHeaderTitle, { marginTop: 18 }]}>
                    💬 TRENDING PHRASES
                  </Text>
                  <View style={styles.phraseWrap}>
                    {trendingPhrases.map((p) => (
                      <TouchableOpacity
                        key={p.phrase}
                        onPress={() => {
                          if (p.category) setSelectedTag(p.category);
                          navigateTab('feed');
                        }}
                        style={styles.phraseChip}
                      >
                        <Text style={styles.phraseChipText}>
                          {p.phrase} ({p.count})
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}
            </>
          )}
        </ScrollView>
      )}

      {/* ===================================================================
          SCREEN 4: 🎮 PLAY & WIN ₦1,000 TRIVIA ARENA
         =================================================================== */}
      {activeTab === 'game' && (
        <ScrollView contentContainerStyle={styles.inboxContainer}>
          <View style={styles.gameHeroBanner}>
            <View style={styles.gameHeroTopRow}>
              <TouchableOpacity
                activeOpacity={1}
                onPress={() => {
                  const next = testerTapCount + 1;
                  setTesterTapCount(next);
                  if (next >= 5) setShowHiddenTesterInput(true);
                }}
              >
                <Text style={styles.gameKicker}>HARDCORE TRIVIA • 10S / QUESTION</Text>
              </TouchableOpacity>
              <View style={styles.playsBadge}>
                <Text style={styles.playsBadgeText}>
                  {isTesterUnlocked
                    ? '♾️ UNLIMITED TESTER'
                    : `${playsRemaining}/${GAME_MAX_PLAYS_PER_DAY} PLAYS LEFT TODAY`}
                </Text>
              </View>
            </View>
            <Text style={styles.gameHeroTitle}>🎮 Win ₦1,000 Per Victory</Text>
            <Text style={styles.gameHeroSub}>
              5 difficult questions • Options A–D • Max 2 plays/day per phone IP.
            </Text>
            {showHiddenTesterInput && !isTesterUnlocked && !activeMatch && (
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
                <TextInput
                  value={testerInput}
                  onChangeText={setTesterInput}
                  placeholder="Enter passcode"
                  placeholderTextColor="#9CA3AF"
                  secureTextEntry
                  style={{
                    flex: 1,
                    backgroundColor: '#0D0D11',
                    color: '#FFF',
                    borderRadius: 10,
                    paddingHorizontal: 10,
                    paddingVertical: 7,
                    fontSize: 11,
                    fontWeight: '700',
                  }}
                />
                <TouchableOpacity
                  onPress={async () => {
                    if (!testerInput.trim()) return;
                    const k = testerInput.trim();
                    setTesterKey(k);
                    await AsyncStorage.setItem('@emous_tester_key', k);
                    const ok = await loadGameStatus(k);
                    setShowHiddenTesterInput(false);
                    showBanner(
                      ok ? 'Unlocked ♾️' : 'Invalid Passcode',
                      ok
                        ? 'Unlimited tester mode active!'
                        : 'Passcode did not match.',
                      ok ? 'lime' : 'pink'
                    );
                  }}
                  style={{
                    backgroundColor: '#0D0D11',
                    paddingHorizontal: 12,
                    borderRadius: 10,
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ color: COLORS.accentYellow, fontWeight: '900', fontSize: 11 }}>
                    UNLOCK
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* ACTIVE QUIZ VIEW */}
          {activeMatch ? (
            <View style={styles.quizCard}>
              <View style={styles.quizTopRow}>
                <Text style={styles.quizProgressText}>
                  QUESTION {qIndex + 1} / {activeMatch.questions.length}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <View
                    style={[
                      styles.timerBadge,
                      qTimer <= 3 && { backgroundColor: COLORS.accentPink },
                    ]}
                  >
                    <Text
                      style={[
                        styles.timerBadgeText,
                        qTimer <= 3 && { color: '#FFFFFF' },
                      ]}
                    >
                      ⏱ {qTimer}s
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setConfirmQuitGame(true)}
                    style={{
                      backgroundColor: '#0D0D11',
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: '#52525B',
                    }}
                  >
                    <Text style={{ color: '#F43F5E', fontWeight: '900', fontSize: 11 }}>
                      QUIT
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {activeMatch.mode === 'vs_player' && (
                <View
                  style={{
                    backgroundColor: '#0D0D11',
                    borderRadius: 10,
                    padding: 8,
                    marginBottom: 8,
                    borderWidth: 1,
                    borderColor: COLORS.accentYellow,
                  }}
                >
                  <Text style={{ color: COLORS.accentYellow, fontWeight: '800', fontSize: 11 }}>
                    ⚔️ 1v1 Code: {activeMatch.inviteCode} — Finish all 5 questions; opponents join via Lobby or Code.
                  </Text>
                </View>
              )}

              {confirmQuitGame && (
                <View
                  style={{
                    backgroundColor: 'rgba(255,30,142,0.18)',
                    borderRadius: 14,
                    padding: 10,
                    marginBottom: 10,
                    borderWidth: 2,
                    borderColor: COLORS.accentPink,
                    gap: 8,
                  }}
                >
                  <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 12 }}>
                    Are you sure you want to quit? (Timer keeps ticking &amp; forfeiting still uses 1 daily play.)
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      onPress={handleConfirmQuitMobileGame}
                      style={{
                        flex: 1,
                        backgroundColor: COLORS.accentPink,
                        paddingVertical: 8,
                        borderRadius: 10,
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 11 }}>
                        YES, QUIT
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setConfirmQuitGame(false)}
                      style={{
                        flex: 1,
                        backgroundColor: '#0D0D11',
                        paddingVertical: 8,
                        borderRadius: 10,
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ color: COLORS.accentLime, fontWeight: '900', fontSize: 11 }}>
                        KEEP PLAYING
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              <Text style={styles.quizTopicPill}>
                {activeMatch.questions[qIndex]?.topic}
              </Text>
              <Text style={styles.quizPrompt}>
                {activeMatch.questions[qIndex]?.prompt}
              </Text>

              <View style={{ gap: 10, marginTop: 12 }}>
                {activeMatch.questions[qIndex]?.options.map((opt, idx) => {
                  const letter = ['A', 'B', 'C', 'D'][idx];
                  return (
                    <TouchableOpacity
                      key={letter}
                      onPress={() => handleSelectAnswer(idx)}
                      style={styles.quizOptionBtn}
                    >
                      <View style={styles.quizOptionLetter}>
                        <Text style={styles.quizOptionLetterText}>{letter}</Text>
                      </View>
                      <Text style={styles.quizOptionText}>{opt}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : (
            <>
              {pendingInviteMatch && (
                <View style={[styles.resultCard, { borderColor: COLORS.accentYellow }]}>
                  <Text style={styles.resultTitle}>
                    ⚔️ 1v1 Code Ready: {pendingInviteMatch.inviteCode}
                  </Text>
                  <Text style={styles.resultBody}>
                    Share this code with your challenger first—your 10s timer won’t start until you tap Start below.
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                    <TouchableOpacity
                      onPress={async () => {
                        await Clipboard.setStringAsync(pendingInviteMatch.inviteCode);
                        showBanner('Copied!', `Code ${pendingInviteMatch.inviteCode} copied.`, 'lime');
                      }}
                      style={[styles.gameActionBtn, { flex: 1, backgroundColor: '#FFFFFF' }]}
                    >
                      <Text style={styles.gameActionBtnDarkText}>📋 COPY CODE</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        const msg = `⚔️ I challenge you on emous ₦1,000 Trivia (${pendingInviteMatch.topic})!\nJoin with code: ${pendingInviteMatch.inviteCode}\nhttps://emous.vercel.app`;
                        Linking.openURL(`https://wa.me/?text=${encodeURIComponent(msg)}`);
                      }}
                      style={[styles.gameActionBtn, { flex: 1, backgroundColor: COLORS.accentLime }]}
                    >
                      <Text style={styles.gameActionBtnDarkText}>💬 WHATSAPP</Text>
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity
                    onPress={() => {
                      setActiveMatch(pendingInviteMatch);
                      setPendingInviteMatch(null);
                      setAnswers([]);
                      setQIndex(0);
                      setQTimer(GAME_SECONDS_PER_QUESTION);
                      quizStartMsRef.current = Date.now();
                    }}
                    style={[styles.gameActionBtn, { backgroundColor: COLORS.accentPink, marginTop: 8 }]}
                  >
                    <Text style={styles.gameActionBtnLightText}>🚀 START MY 5 QUESTIONS</Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* RESULT CARD */}
              {gameResult && (
                <View
                  style={[
                    styles.resultCard,
                    gameResult.wonPrize && { borderColor: COLORS.accentLime },
                  ]}
                >
                  <Text style={styles.resultTitle}>
                    {gameResult.wonPrize
                      ? '🏆 WINNER — ₦1,000 UNLOCKED!'
                      : gameResult.waitingForOpponent
                      ? '⏳ 1v1 SCORE SUBMITTED'
                      : 'GAME OVER'}
                  </Text>
                  <Text style={styles.resultMeta}>
                    Score: {gameResult.score}/{gameResult.totalQuestions} • Time:{' '}
                    {(gameResult.totalTimeMs / 1000).toFixed(1)}s
                  </Text>
                  <Text style={styles.resultBody}>{gameResult.outcomeMessage}</Text>

                  {gameResult.waitingForOpponent && (
                    <TouchableOpacity
                      onPress={handleCheckOpponent}
                      style={[styles.gameActionBtn, { backgroundColor: COLORS.accentYellow, marginTop: 10 }]}
                    >
                      <Text style={styles.gameActionBtnDarkText}>
                        🔄 CHECK OPPONENT RESULT ({gameResult.inviteCode})
                      </Text>
                    </TouchableOpacity>
                  )}

                  {gameResult.wonPrize && gameResult.winningCode && (
                    <View style={styles.winnerClaimBox}>
                      <Text style={styles.winningCodeLabel}>
                        EXACT ADMIN VERIFICATION CODE:
                      </Text>
                      <TouchableOpacity
                        onPress={async () => {
                          await Clipboard.setStringAsync(gameResult.winningCode!);
                          showBanner('Copied!', `Code ${gameResult.winningCode} copied.`, 'lime');
                        }}
                        style={styles.winningCodePill}
                      >
                        <Text style={styles.winningCodeText}>
                          {gameResult.winningCode} (TAP TO COPY)
                        </Text>
                      </TouchableOpacity>
                      <Text style={styles.claimSubtext}>
                        Send this code + your bank account number to Admin for ₦1,000 transfer:
                      </Text>
                      <View style={styles.claimContactRow}>
                        <TouchableOpacity
                          onPress={() => {
                            const msg = `Hi Admin! I won ₦1,000 on emous Trivia.\nHandle: @${currentHandle}\nWinning Code: ${gameResult.winningCode}\nScore: ${gameResult.score}/5 in ${(gameResult.totalTimeMs / 1000).toFixed(1)}s\nBank Account:`;
                            Linking.openURL(
                              `https://wa.me/${GAME_ADMIN_WHATSAPP.replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`
                            );
                          }}
                          style={[styles.claimContactBtn, { backgroundColor: COLORS.accentLime }]}
                        >
                          <Text style={styles.gameActionBtnDarkText}>💬 WHATSAPP ADMIN</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => {
                            const subj = `emous ₦1,000 Winner Claim - ${gameResult.winningCode}`;
                            const body = `Handle: @${currentHandle}\nWinning Code: ${gameResult.winningCode}\nScore: ${gameResult.score}/5\nBank Name:\nAccount Number:\nAccount Name:`;
                            Linking.openURL(
                              `mailto:${GAME_ADMIN_EMAIL}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`
                            );
                          }}
                          style={[styles.claimContactBtn, { backgroundColor: '#FFFFFF' }]}
                        >
                          <Text style={styles.gameActionBtnDarkText}>✉️ EMAIL ADMIN</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                </View>
              )}

              {/* STYLED 2-COLUMN DROPDOWNS: CATEGORY & THEME SONG */}
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => setGamePickerMode('topic')}
                  style={{
                    flex: 1,
                    backgroundColor: COLORS.bgSurface,
                    borderRadius: 18,
                    padding: 12,
                    borderWidth: 3,
                    borderColor: COLORS.accentLime,
                    elevation: 5,
                  }}
                >
                  <Text style={{ color: COLORS.accentLime, fontWeight: '900', fontSize: 10, marginBottom: 4 }}>
                    🎯 CATEGORY
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 12, flex: 1 }} numberOfLines={1}>
                      {gameTopic}
                    </Text>
                    <Text style={{ color: COLORS.accentLime, fontWeight: '900', fontSize: 12, marginLeft: 4 }}>
                      {gamePickerMode === 'topic' ? '▴' : '▾'}
                    </Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => setGamePickerMode('song')}
                  style={{
                    flex: 1,
                    backgroundColor: COLORS.bgSurface,
                    borderRadius: 18,
                    padding: 12,
                    borderWidth: 3,
                    borderColor: COLORS.accentYellow,
                    elevation: 5,
                  }}
                >
                  <Text style={{ color: COLORS.accentYellow, fontWeight: '900', fontSize: 10, marginBottom: 4 }}>
                    🎵 THEME SONG
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 12, flex: 1 }} numberOfLines={1}>
                      {gameMusicEnabled
                        ? (GAME_THEME_SONGS.find((s) => s.id === gameThemeSong)?.label || '🔥 Afro-Bounce')
                        : '🔇 Muted'}
                    </Text>
                    <Text style={{ color: COLORS.accentYellow, fontWeight: '900', fontSize: 12, marginLeft: 4 }}>
                      {gamePickerMode === 'song' ? '▴' : '▾'}
                    </Text>
                  </View>
                </TouchableOpacity>
              </View>

              <Modal visible={Boolean(gamePickerMode)} transparent animationType="fade">
                <View style={styles.modalBackdrop}>
                  <View style={styles.modalSheet}>
                    <View style={styles.modalTopRow}>
                      <Text style={styles.modalHeaderTitle}>
                        {gamePickerMode === 'topic' ? '🎯 SELECT CATEGORY' : '🎵 SELECT THEME SONG'}
                      </Text>
                      <TouchableOpacity onPress={() => setGamePickerMode(null)}>
                        <Text style={styles.closeBtnText}>✕</Text>
                      </TouchableOpacity>
                    </View>
                    <ScrollView style={{ maxHeight: 340 }}>
                      {gamePickerMode === 'topic' ? (
                        GAME_TOPICS.map((t) => (
                          <TouchableOpacity
                            key={t}
                            onPress={() => {
                              setGameTopic(t);
                              setGamePickerMode(null);
                            }}
                            style={{
                              paddingVertical: 12,
                              paddingHorizontal: 14,
                              borderRadius: 12,
                              marginBottom: 8,
                              backgroundColor: gameTopic === t ? COLORS.accentLime : '#0D0D11',
                            }}
                          >
                            <Text
                              style={{
                                fontWeight: '900',
                                fontSize: 13,
                                color: gameTopic === t ? '#0D0D11' : '#FFF',
                              }}
                            >
                              {t}
                            </Text>
                          </TouchableOpacity>
                        ))
                      ) : (
                        <>
                          {GAME_THEME_SONGS.map((s) => (
                            <TouchableOpacity
                              key={s.id}
                              onPress={() => {
                                setGameThemeSong(s.id);
                                setGameMusicEnabled(true);
                                setGamePickerMode(null);
                              }}
                              style={{
                                paddingVertical: 12,
                                paddingHorizontal: 14,
                                borderRadius: 12,
                                marginBottom: 8,
                                backgroundColor:
                                  gameMusicEnabled && gameThemeSong === s.id
                                    ? COLORS.accentPink
                                    : '#0D0D11',
                              }}
                            >
                              <Text style={{ fontWeight: '900', fontSize: 13, color: '#FFF' }}>
                                {s.label}
                              </Text>
                            </TouchableOpacity>
                          ))}
                          <TouchableOpacity
                            onPress={() => {
                              setGameMusicEnabled(false);
                              setGamePickerMode(null);
                            }}
                            style={{
                              paddingVertical: 12,
                              paddingHorizontal: 14,
                              borderRadius: 12,
                              backgroundColor: !gameMusicEnabled ? COLORS.accentYellow : '#0D0D11',
                            }}
                          >
                            <Text
                              style={{
                                fontWeight: '900',
                                fontSize: 13,
                                color: !gameMusicEnabled ? '#0D0D11' : '#FFF',
                              }}
                            >
                              🔇 Muted (No Music)
                            </Text>
                          </TouchableOpacity>
                        </>
                      )}
                    </ScrollView>
                  </View>
                </View>
              </Modal>

              {/* MODE 1: VS SYSTEM */}
              <View style={styles.gameModeCard}>
                <Text style={styles.gameModeTitle}>🤖 VS SYSTEM (HARDEST)</Text>
                <Text style={styles.gameModeDesc}>
                  Answer all 5/5 difficult questions correctly (10s each) to win ₦1,000.
                </Text>
                <TouchableOpacity
                  disabled={loadingGame || playsRemaining <= 0}
                  onPress={() => handleStartGame('vs_system', 'create')}
                  style={[
                    styles.gameActionBtn,
                    { backgroundColor: COLORS.accentPink },
                    (loadingGame || playsRemaining <= 0) && { opacity: 0.5 },
                  ]}
                >
                  <Text style={styles.gameActionBtnLightText}>
                    {playsRemaining <= 0
                      ? 'DAILY LIMIT REACHED (2/2)'
                      : 'START VS SYSTEM 🚀'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* MODE 2: 1V1 VS ANOTHER USER */}
              <View style={styles.gameModeCard}>
                <Text style={styles.gameModeTitle}>⚔️ 1v1 VS ANOTHER USER</Text>
                <Text style={styles.gameModeDesc}>
                  Beat your opponent’s score (or faster time on tie) AND score ≥60% (3/5+) to win ₦1,000.
                </Text>

                <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                  <TouchableOpacity
                    disabled={loadingGame || playsRemaining <= 0}
                    onPress={() => handleStartGame('vs_player', 'automatch')}
                    style={[
                      styles.gameActionBtn,
                      { flex: 1, backgroundColor: COLORS.accentLime },
                      (loadingGame || playsRemaining <= 0) && { opacity: 0.5 },
                    ]}
                  >
                    <Text style={styles.gameActionBtnDarkText}>⚡ AUTO-MATCH</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={loadingGame || playsRemaining <= 0}
                    onPress={() => handleStartGame('vs_player', 'create')}
                    style={[
                      styles.gameActionBtn,
                      { flex: 1, backgroundColor: COLORS.accentYellow },
                      (loadingGame || playsRemaining <= 0) && { opacity: 0.5 },
                    ]}
                  >
                    <Text style={styles.gameActionBtnDarkText}>🔗 INVITE CODE</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.joinCodeRow}>
                  <TextInput
                    value={joinCodeInput}
                    onChangeText={setJoinCodeInput}
                    placeholder="Enter code (e.g. PLAY-7K9P)"
                    placeholderTextColor="#888"
                    autoCapitalize="characters"
                    style={styles.joinCodeInput}
                  />
                  <TouchableOpacity
                    disabled={loadingGame || playsRemaining <= 0 || !joinCodeInput.trim()}
                    onPress={() =>
                      handleStartGame('vs_player', 'join', joinCodeInput.trim())
                    }
                    style={[
                      styles.joinCodeBtn,
                      (!joinCodeInput.trim() || playsRemaining <= 0) && { opacity: 0.5 },
                    ]}
                  >
                    <Text style={styles.gameActionBtnLightText}>JOIN</Text>
                  </TouchableOpacity>
                </View>

                {openLobby.length > 0 && (
                  <View style={{ marginTop: 12, gap: 6 }}>
                    <Text style={styles.lobbyHeaderText}>
                      OPEN 1v1 LOBBY ({openLobby.length} WAITING):
                    </Text>
                    {openLobby.map((m) => (
                      <TouchableOpacity
                        key={m.matchId}
                        disabled={playsRemaining <= 0}
                        onPress={() =>
                          handleStartGame('vs_player', 'join', m.inviteCode)
                        }
                        style={styles.lobbyRow}
                      >
                        <Text style={styles.lobbyRowText}>
                          ⚔️ @{m.hostHandle} • {m.topic}
                        </Text>
                        <Text style={styles.lobbyJoinPill}>CHALLENGE</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

              {/* PUBLIC RANKED LEADERBOARD */}
              <Text style={[styles.sectionHeaderTitle, { marginTop: 16 }]}>
                🏅 RANKED LEADERBOARD (SCORE & FASTEST TIME)
              </Text>
              <View style={styles.leaderboardBox}>
                {leaderboard.length === 0 ? (
                  <Text style={styles.emptySubtitle}>
                    No rounds completed yet. Be #1 on the board!
                  </Text>
                ) : (
                  leaderboard.map((row) => (
                    <View key={`${row.rank}-${row.createdAt}-${row.handle}`} style={styles.leaderRow}>
                      <Text style={styles.leaderRank}>#{row.rank}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.leaderHandle}>
                          @{row.handle} {row.wonPrize ? '🏆' : ''}
                        </Text>
                        <Text style={styles.leaderMeta}>
                          {row.topic} • {row.mode === 'vs_system' ? 'Vs System' : '1v1'}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.leaderScore}>
                          {row.score}/{row.totalQuestions}
                        </Text>
                        <Text style={styles.leaderTime}>
                          {(row.totalTimeMs / 1000).toFixed(1)}s
                        </Text>
                      </View>
                    </View>
                  ))
                )}
              </View>
            </>
          )}
        </ScrollView>
      )}

      {/* ===================================================================
          NATIVE BOTTOM NAVIGATION BAR (FEED | TRENDS | PLAY | INBOX | + DROP)
         =================================================================== */}
      <View style={styles.bottomNavBar}>
        <TouchableOpacity
          onPress={() => navigateTab('feed')}
          style={[
            styles.bottomNavItem,
            activeTab === 'feed' && styles.bottomNavItemActivePink,
          ]}
        >
          <Text style={styles.bottomNavIcon}>🔥</Text>
          <Text
            style={[
              styles.bottomNavLabel,
              activeTab === 'feed' && { color: '#FFFFFF' },
            ]}
          >
            Feed
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => navigateTab('trending')}
          style={[
            styles.bottomNavItem,
            activeTab === 'trending' && styles.bottomNavItemActiveYellow,
          ]}
        >
          <Text style={styles.bottomNavIcon}>📈</Text>
          <Text
            style={[
              styles.bottomNavLabel,
              activeTab === 'trending' && { color: '#0D0D11' },
            ]}
          >
            Trends
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => navigateTab('game')}
          style={[
            styles.bottomNavItem,
            activeTab === 'game' && styles.bottomNavItemActiveLime,
          ]}
        >
          <Text style={styles.bottomNavIcon}>🎮</Text>
          <Text
            style={[
              styles.bottomNavLabel,
              activeTab === 'game' && { color: '#0D0D11' },
            ]}
          >
            Play ₦1k
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => navigateTab('inbox')}
          style={[
            styles.bottomNavItem,
            activeTab === 'inbox' && styles.bottomNavItemActiveLime,
          ]}
        >
          <Text style={styles.bottomNavIcon}>🤫</Text>
          <Text
            style={[
              styles.bottomNavLabel,
              activeTab === 'inbox' && { color: '#0D0D11' },
            ]}
          >
            Inbox{unreadCount > 0 ? ` (${unreadCount})` : ''}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setComposerVisible(true)}
          style={[styles.bottomNavItem, styles.bottomNavDropBtn]}
        >
          <Text style={styles.bottomNavIcon}>➕</Text>
          <Text style={[styles.bottomNavLabel, { color: '#FFFFFF' }]}>Drop</Text>
        </TouchableOpacity>
      </View>

      {/* ===================================================================
          MODAL: VISUAL POST COMPOSER WITH 🎲 CARD SHUFFLER
         =================================================================== */}
      <Modal visible={composerVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <ScrollView
            contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.modalSheet}>
              <View style={styles.modalTopRow}>
                <Text style={styles.modalHeaderTitle}>NEW CONFESSION CARD</Text>
                <TouchableOpacity onPress={() => setComposerVisible(false)}>
                  <Text style={styles.closeBtnText}>✕</Text>
                </TouchableOpacity>
              </View>

              <LinearGradient
                colors={
                  (draftBg.colors || ['#FF1E8E', '#7928CA']) as [
                    string,
                    string,
                    ...string[]
                  ]
                }
                style={styles.composerPreviewCard}
              >
                <View style={styles.cardTopRow}>
                  <Text style={styles.authorBadgeText}>🎭 @{currentHandle}</Text>
                  <TouchableOpacity
                    onPress={handleDiceShuffle}
                    style={styles.diceShufflerBtn}
                  >
                    <Text style={styles.diceShufflerText}>
                      🎲 Shuffle ({draftBg.name})
                    </Text>
                  </TouchableOpacity>
                </View>

                <TextInput
                  value={draftText}
                  onChangeText={(t) => setDraftText(t.slice(0, 300))}
                  placeholder="Type your 300-char confession..."
                  placeholderTextColor="rgba(255,255,255,0.65)"
                  multiline
                  style={[
                    styles.composerInput,
                    { color: draftBg.textColor || '#FFFFFF' },
                  ]}
                />

                <Text style={styles.charCountText}>{draftText.length}/300</Text>
              </LinearGradient>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                style={{ marginVertical: 12 }}
              >
                {POPULAR_TAGS.map((tag) => (
                  <TouchableOpacity
                    key={tag}
                    onPress={() => setDraftTag(tag)}
                    style={[
                      styles.tagFilterPill,
                      draftTag === tag && { backgroundColor: COLORS.accentPink },
                    ]}
                  >
                    <Text style={styles.tagFilterText}>{tag}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <TouchableOpacity
                onPress={handlePublishPost}
                disabled={isPublishing}
                style={[
                  styles.publishCtaBtn,
                  isPublishing && { opacity: 0.7 },
                ]}
              >
                <Text style={styles.publishCtaText}>
                  {isPublishing ? 'DROPPING CARD...' : 'DROP VISUAL CARD 🚀'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* ===================================================================
          SCREEN 4: 9:16 INSTAGRAM / SNAPCHAT STORY SHARE GENERATOR MODAL
         =================================================================== */}
      <Modal
        visible={Boolean(activeStoryItem)}
        animationType="slide"
        transparent
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalTopRow}>
              <Text style={styles.modalHeaderTitle}>
                9:16 STORY SHARE GENERATOR
              </Text>
              <TouchableOpacity onPress={() => setActiveStoryItem(null)}>
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* 9:16 Proportioned Vertical Story Canvas */}
            <ViewShot
              ref={storyViewShotRef}
              options={{ format: 'png', quality: 1 }}
              style={[
                styles.storyCanvas9x16,
                { backgroundColor: activeStoryPair.canvasBg },
              ]}
            >
              <View style={styles.storyTopHandleBadge}>
                <Text style={styles.storyTopHandleText}>
                  ASK @{currentHandle.toUpperCase()}
                </Text>
              </View>

              {/* Top Card: Vibrant Box with Anonymous Question */}
              <View
                style={[
                  styles.storyQuestionBox,
                  { backgroundColor: activeStoryPair.topCardBg },
                ]}
              >
                <Text style={styles.storyBoxKicker}>
                  🤫 ANONYMOUS CONFESSION
                </Text>
                <Text
                  style={[
                    styles.storyBoxMainText,
                    { color: activeStoryPair.topCardText },
                  ]}
                >
                  “{activeStoryItem?.question}”
                </Text>
              </View>

              {/* Bottom Card: Contrasting Box with User's Typed Response */}
              <View
                style={[
                  styles.storyReplyBox,
                  { backgroundColor: activeStoryPair.bottomCardBg },
                ]}
              >
                <Text style={styles.storyBoxKicker}>
                  ⚡ @{currentHandle.toUpperCase()} REPLIED
                </Text>
                <Text
                  style={[
                    styles.storyBoxMainText,
                    { color: activeStoryPair.bottomCardText },
                  ]}
                >
                  {replyDraft.trim() || 'Type your comeback below... 👀'}
                </Text>
              </View>

              {/* Subtle but Clear Watermark at Bottom */}
              <View style={styles.storyWatermarkPill}>
                <Text style={styles.storyWatermarkText}>
                  {BRAND.domain}/ask/{currentHandle}
                </Text>
              </View>
            </ViewShot>

            <TextInput
              value={replyDraft}
              onChangeText={(t) => setReplyDraft(t.slice(0, 300))}
              placeholder="Type your response for the bottom card..."
              placeholderTextColor="#9CA3AF"
              style={styles.storyReplyInput}
            />

            <TouchableOpacity
              onPress={handleExportAndShareStory}
              style={styles.storyShareActionBtn}
            >
              <Text style={styles.storyShareActionText}>
                📸 SHARE TO IG / SNAPCHAT STORY
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      {/* ===================================================================
          NON-BLOCKING NEO-BRUTALIST FLOATING POPUP TOAST
         =================================================================== */}
      {banner && (
        <View style={styles.floatingToastWrapper} pointerEvents="box-none">
          <View
            style={[
              styles.floatingToastCard,
              banner.tone === 'pink' && { backgroundColor: COLORS.accentPink },
              banner.tone === 'yellow' && { backgroundColor: COLORS.accentYellow },
              banner.tone === 'lime' && { backgroundColor: COLORS.accentLime },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.floatingToastTitle,
                  banner.tone === 'pink' && { color: '#FFFFFF' },
                ]}
              >
                {banner.title}
              </Text>
              <Text
                style={[
                  styles.floatingToastMsg,
                  banner.tone === 'pink' && { color: '#FFF5FA' },
                ]}
              >
                {banner.message}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setBanner(null)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={styles.floatingToastClose}
            >
              <Text
                style={[
                  styles.floatingToastCloseText,
                  banner.tone === 'pink' && { color: '#FFFFFF' },
                ]}
              >
                ✕
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bgPrimary,
    paddingTop: Platform.OS === 'android' ? 28 : 0,
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 3,
    borderBottomColor: '#000',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.bgSurface,
  },
  brandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandLogoText: {
    backgroundColor: COLORS.accentLime,
    color: COLORS.textDark,
    fontWeight: '900',
    fontSize: 22,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#000',
    overflow: 'hidden',
  },
  handlePill: {
    backgroundColor: '#000',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  handlePillText: {
    color: COLORS.accentYellow,
    fontSize: 11,
    fontWeight: '800',
  },
  navTabs: {
    flexDirection: 'row',
    gap: 8,
  },
  navTabBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#000',
    backgroundColor: '#0D0D11',
  },
  navTabActivePink: {
    backgroundColor: COLORS.accentPink,
  },
  navTabActiveLime: {
    backgroundColor: COLORS.accentLime,
  },
  navTabText: {
    color: '#D1D5DB',
    fontWeight: '900',
    fontSize: 12,
  },
  feedToggleContainer: {
    flexDirection: 'row',
    margin: 14,
    backgroundColor: COLORS.bgSurface,
    borderRadius: 16,
    padding: 4,
    borderWidth: 2,
    borderColor: '#000',
  },
  feedToggleBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 12,
  },
  feedToggleActiveLime: {
    backgroundColor: COLORS.accentLime,
  },
  feedToggleActivePink: {
    backgroundColor: COLORS.accentPink,
  },
  feedToggleText: {
    color: '#9CA3AF',
    fontWeight: '900',
    fontSize: 12,
  },
  tagScroll: {
    paddingHorizontal: 14,
    gap: 8,
    alignItems: 'center',
  },
  tagFilterPill: {
    backgroundColor: COLORS.bgSurface,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#000',
    marginRight: 8,
  },
  tagFilterText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 12,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedList: {
    paddingHorizontal: 14,
    paddingBottom: 100,
    gap: 16,
  },
  visualCardWrapper: {
    borderRadius: 24,
    borderWidth: 3,
    borderColor: '#000',
    overflow: 'hidden',
    marginBottom: 16,
  },
  visualCardBg: {
    minHeight: 230,
    borderRadius: 22,
  },
  imageDarkOverlay: {
    flex: 1,
    backgroundColor: 'rgba(13,13,17,0.52)',
  },
  visualCardContent: {
    flex: 1,
    padding: 18,
    justifyContent: 'space-between',
    minHeight: 230,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  authorBadge: {
    backgroundColor: 'rgba(0,0,0,0.8)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  authorBadgeText: {
    color: '#FFF',
    fontWeight: '800',
    fontSize: 12,
  },
  timestampBadge: {
    backgroundColor: COLORS.accentYellow,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#000',
  },
  timestampText: {
    color: '#0D0D11',
    fontWeight: '900',
    fontSize: 11,
  },
  postBodyText: {
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 23,
    marginVertical: 14,
  },
  cardBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  solidTagBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#000',
  },
  solidTagText: {
    fontWeight: '900',
    fontSize: 12,
  },
  reportFlagBtn: {
    backgroundColor: 'rgba(0,0,0,0.82)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#000',
  },
  reportFlagText: {
    color: '#FFF',
    fontWeight: '800',
    fontSize: 12,
  },
  bottomActionBar: {
    position: 'absolute',
    bottom: 20,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  inboxFabButton: {
    backgroundColor: COLORS.accentLime,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 999,
    borderWidth: 3,
    borderColor: '#000',
    elevation: 6,
  },
  inboxFabText: {
    color: '#0D0D11',
    fontWeight: '900',
    fontSize: 14,
  },
  fabButton: {
    backgroundColor: COLORS.accentPink,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 999,
    borderWidth: 3,
    borderColor: '#000',
    elevation: 6,
  },
  fabButtonText: {
    color: '#FFF',
    fontWeight: '900',
    fontSize: 14,
  },
  loadingText: {
    color: COLORS.accentLime,
    fontWeight: '800',
    fontSize: 13,
    marginTop: 12,
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  floatingToastWrapper: {
    position: 'absolute',
    top: 66,
    left: 14,
    right: 14,
    zIndex: 999,
  },
  floatingToastCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.accentLime,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 3,
    borderColor: '#000',
    elevation: 10,
  },
  floatingToastTitle: {
    color: '#0D0D11',
    fontWeight: '900',
    fontSize: 13,
    marginBottom: 2,
  },
  floatingToastMsg: {
    color: '#181820',
    fontWeight: '700',
    fontSize: 12,
  },
  floatingToastClose: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  floatingToastCloseText: {
    color: '#0D0D11',
    fontWeight: '900',
    fontSize: 15,
  },
  emptyTitle: {
    color: '#FFF',
    fontWeight: '900',
    fontSize: 18,
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtitle: {
    color: '#A1A1AA',
    fontWeight: '600',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 16,
    paddingHorizontal: 24,
  },
  retryBtn: {
    backgroundColor: COLORS.accentLime,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 3,
    borderColor: '#000',
  },
  retryBtnText: {
    color: '#0D0D11',
    fontWeight: '900',
    fontSize: 13,
  },
  inboxContainer: {
    padding: 16,
    paddingBottom: 80,
  },
  inboxHookBanner: {
    backgroundColor: COLORS.accentLime,
    borderRadius: 24,
    padding: 18,
    borderWidth: 3,
    borderColor: '#000',
    marginBottom: 20,
  },
  inboxHookKicker: {
    color: '#0D0D11',
    fontWeight: '900',
    fontSize: 10,
    marginBottom: 4,
  },
  inboxHookTitle: {
    color: '#0D0D11',
    fontWeight: '900',
    fontSize: 22,
    lineHeight: 28,
    marginBottom: 14,
  },
  linkDisplayBox: {
    backgroundColor: '#FFF',
    padding: 12,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#000',
    marginBottom: 10,
  },
  linkDisplayText: {
    color: '#0D0D11',
    fontWeight: '900',
    fontSize: 16,
    textAlign: 'center',
  },
  copyGiantButton: {
    backgroundColor: COLORS.accentPink,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 3,
    borderColor: '#000',
    alignItems: 'center',
  },
  copyGiantButtonText: {
    color: '#FFF',
    fontWeight: '900',
    fontSize: 15,
  },
  switchDemoBtn: {
    marginTop: 10,
    alignItems: 'center',
  },
  switchDemoBtnText: {
    color: '#0D0D11',
    fontWeight: '800',
    fontSize: 12,
    textDecorationLine: 'underline',
  },
  sectionHeaderTitle: {
    color: '#FFF',
    fontWeight: '900',
    fontSize: 18,
    marginBottom: 12,
  },
  secretNoteCard: {
    backgroundColor: COLORS.bgSurface,
    borderRadius: 22,
    padding: 16,
    borderWidth: 3,
    borderColor: '#000',
    marginBottom: 14,
  },
  secretNoteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  unreadBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#000',
  },
  unreadBadgeText: {
    fontWeight: '900',
    fontSize: 10,
  },
  burnTimerText: {
    color: '#9CA3AF',
    fontSize: 11,
    fontWeight: '700',
  },
  questionHighlightBox: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#000',
    marginBottom: 10,
  },
  questionHighlightText: {
    fontWeight: '900',
    fontSize: 17,
  },
  replyPreviewBox: {
    padding: 10,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#000',
    marginBottom: 10,
  },
  replyPreviewText: {
    fontWeight: '800',
    fontSize: 13,
  },
  shareReplyBtn: {
    backgroundColor: COLORS.accentLime,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
  },
  shareReplyBtnText: {
    color: '#0D0D11',
    fontWeight: '900',
    fontSize: 13,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    padding: 16,
  },
  modalSheet: {
    backgroundColor: COLORS.bgSurface,
    borderRadius: 26,
    padding: 18,
    borderWidth: 3,
    borderColor: '#000',
  },
  modalTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalHeaderTitle: {
    color: COLORS.accentLime,
    fontWeight: '900',
    fontSize: 15,
  },
  closeBtnText: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '900',
  },
  composerPreviewCard: {
    borderRadius: 20,
    padding: 16,
    minHeight: 190,
    justifyContent: 'space-between',
    borderWidth: 2,
    borderColor: '#000',
  },
  diceShufflerBtn: {
    backgroundColor: COLORS.accentYellow,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#000',
  },
  diceShufflerText: {
    color: '#0D0D11',
    fontWeight: '900',
    fontSize: 11,
  },
  composerInput: {
    fontSize: 19,
    fontWeight: '800',
    marginVertical: 12,
  },
  charCountText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '800',
    alignSelf: 'flex-end',
  },
  publishCtaBtn: {
    backgroundColor: COLORS.accentLime,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: '#000',
    alignItems: 'center',
  },
  publishCtaText: {
    color: '#0D0D11',
    fontWeight: '900',
    fontSize: 16,
  },
  storyCanvas9x16: {
    width: 240,
    height: 426,
    alignSelf: 'center',
    borderRadius: 24,
    padding: 14,
    borderWidth: 3,
    borderColor: '#000',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  storyTopHandleBadge: {
    backgroundColor: COLORS.accentYellow,
    alignSelf: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#000',
  },
  storyTopHandleText: {
    color: '#0D0D11',
    fontWeight: '900',
    fontSize: 10,
  },
  storyQuestionBox: {
    padding: 12,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#000',
  },
  storyReplyBox: {
    padding: 12,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#000',
  },
  storyBoxKicker: {
    backgroundColor: '#000',
    color: COLORS.accentLime,
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    fontSize: 8,
    fontWeight: '900',
    marginBottom: 6,
  },
  storyBoxMainText: {
    fontWeight: '900',
    fontSize: 14,
    lineHeight: 19,
  },
  storyWatermarkPill: {
    backgroundColor: COLORS.accentPink,
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#000',
  },
  storyWatermarkText: {
    color: '#FFF',
    fontWeight: '900',
    fontSize: 10,
  },
  storyReplyInput: {
    backgroundColor: '#0D0D11',
    color: '#FFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 2,
    borderColor: '#374151',
    fontWeight: '700',
    marginBottom: 12,
  },
  storyShareActionBtn: {
    backgroundColor: COLORS.accentPink,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: '#000',
    alignItems: 'center',
  },
  storyShareActionText: {
    color: '#FFF',
    fontWeight: '900',
    fontSize: 14,
  },
  headerBackBtn: {
    backgroundColor: COLORS.bgSurface,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.accentLime,
    marginRight: 6,
  },
  headerBackText: {
    color: COLORS.accentLime,
    fontWeight: '900',
    fontSize: 12,
  },
  bottomNavBar: {
    flexDirection: 'row',
    backgroundColor: '#121218',
    borderTopWidth: 3,
    borderTopColor: '#000',
    paddingHorizontal: 6,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 18 : 10,
    gap: 4,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bottomNavItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  bottomNavItemActivePink: {
    backgroundColor: COLORS.accentPink,
    borderColor: '#000',
  },
  bottomNavItemActiveYellow: {
    backgroundColor: COLORS.accentYellow,
    borderColor: '#000',
  },
  bottomNavItemActiveLime: {
    backgroundColor: COLORS.accentLime,
    borderColor: '#000',
  },
  bottomNavDropBtn: {
    backgroundColor: COLORS.accentPink,
    borderColor: '#000',
  },
  bottomNavIcon: {
    fontSize: 16,
    marginBottom: 2,
  },
  bottomNavLabel: {
    color: '#D4D4D8',
    fontWeight: '900',
    fontSize: 10,
  },
  trendingBanner: {
    backgroundColor: COLORS.accentYellow,
    borderRadius: 24,
    padding: 18,
    borderWidth: 3,
    borderColor: '#000',
    marginBottom: 18,
  },
  periodRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  periodPill: {
    backgroundColor: '#0D0D11',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#000',
  },
  periodPillText: {
    color: '#FFF',
    fontWeight: '900',
    fontSize: 11,
  },
  trendGrid: {
    gap: 10,
  },
  trendTagCard: {
    backgroundColor: COLORS.bgSurface,
    borderRadius: 18,
    padding: 14,
    borderWidth: 2,
    borderColor: '#000',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  trendTagTitle: {
    color: COLORS.accentLime,
    fontWeight: '900',
    fontSize: 16,
  },
  trendTagMeta: {
    color: '#D4D4D8',
    fontWeight: '700',
    fontSize: 12,
  },
  phraseWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  phraseChip: {
    backgroundColor: '#1F1F29',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#000',
  },
  phraseChipText: {
    color: COLORS.accentYellow,
    fontWeight: '800',
    fontSize: 12,
  },
  gameHeroBanner: {
    backgroundColor: COLORS.accentLime,
    borderRadius: 24,
    padding: 16,
    borderWidth: 3,
    borderColor: '#000',
    marginBottom: 16,
  },
  gameHeroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 6,
  },
  gameKicker: {
    color: '#0D0D11',
    fontWeight: '900',
    fontSize: 10,
  },
  playsBadge: {
    backgroundColor: '#0D0D11',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  playsBadgeText: {
    color: COLORS.accentYellow,
    fontWeight: '900',
    fontSize: 10,
  },
  gameHeroTitle: {
    color: '#0D0D11',
    fontWeight: '900',
    fontSize: 22,
  },
  gameHeroSub: {
    color: '#181820',
    fontWeight: '700',
    fontSize: 12,
    marginTop: 4,
  },
  quizCard: {
    backgroundColor: COLORS.bgSurface,
    borderRadius: 24,
    padding: 18,
    borderWidth: 3,
    borderColor: COLORS.accentLime,
    marginBottom: 20,
  },
  quizTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  quizProgressText: {
    color: COLORS.accentLime,
    fontWeight: '900',
    fontSize: 12,
  },
  timerBadge: {
    backgroundColor: COLORS.accentYellow,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#000',
  },
  timerBadgeText: {
    color: '#0D0D11',
    fontWeight: '900',
    fontSize: 13,
  },
  quizTopicPill: {
    color: COLORS.accentPink,
    fontWeight: '900',
    fontSize: 11,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  quizPrompt: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 17,
    lineHeight: 24,
  },
  quizOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#0D0D11',
    borderRadius: 16,
    padding: 12,
    borderWidth: 2,
    borderColor: '#27272A',
  },
  quizOptionLetter: {
    width: 30,
    height: 30,
    borderRadius: 999,
    backgroundColor: COLORS.accentYellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quizOptionLetterText: {
    color: '#0D0D11',
    fontWeight: '900',
    fontSize: 13,
  },
  quizOptionText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
    flex: 1,
  },
  resultCard: {
    backgroundColor: COLORS.bgSurface,
    borderRadius: 22,
    padding: 16,
    borderWidth: 3,
    borderColor: COLORS.accentPink,
    marginBottom: 16,
  },
  resultTitle: {
    color: COLORS.accentYellow,
    fontWeight: '900',
    fontSize: 17,
    marginBottom: 4,
  },
  resultMeta: {
    color: COLORS.accentLime,
    fontWeight: '800',
    fontSize: 12,
    marginBottom: 6,
  },
  resultBody: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
    lineHeight: 19,
  },
  winnerClaimBox: {
    marginTop: 12,
    backgroundColor: '#0D0D11',
    borderRadius: 16,
    padding: 12,
    borderWidth: 2,
    borderColor: COLORS.accentLime,
    gap: 8,
  },
  winningCodeLabel: {
    color: COLORS.accentYellow,
    fontWeight: '900',
    fontSize: 10,
  },
  winningCodePill: {
    backgroundColor: COLORS.accentPink,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  winningCodeText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 15,
  },
  claimSubtext: {
    color: '#D4D4D8',
    fontWeight: '700',
    fontSize: 11,
  },
  claimContactRow: {
    flexDirection: 'row',
    gap: 8,
  },
  claimContactBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
  },
  gameModeCard: {
    backgroundColor: COLORS.bgSurface,
    borderRadius: 22,
    padding: 16,
    borderWidth: 3,
    borderColor: '#000',
    marginBottom: 14,
  },
  gameModeTitle: {
    color: COLORS.accentYellow,
    fontWeight: '900',
    fontSize: 15,
    marginBottom: 4,
  },
  gameModeDesc: {
    color: '#D4D4D8',
    fontWeight: '700',
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 10,
  },
  gameActionBtn: {
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
  },
  gameActionBtnLightText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 12,
  },
  gameActionBtnDarkText: {
    color: '#0D0D11',
    fontWeight: '900',
    fontSize: 12,
  },
  joinCodeRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  joinCodeInput: {
    flex: 1,
    backgroundColor: '#0D0D11',
    color: '#FFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 2,
    borderColor: '#27272A',
    fontWeight: '800',
    fontSize: 13,
  },
  joinCodeBtn: {
    backgroundColor: COLORS.accentPink,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#000',
    justifyContent: 'center',
  },
  lobbyHeaderText: {
    color: COLORS.accentLime,
    fontWeight: '900',
    fontSize: 11,
  },
  lobbyRow: {
    backgroundColor: '#0D0D11',
    borderRadius: 12,
    padding: 10,
    borderWidth: 2,
    borderColor: '#27272A',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  lobbyRowText: {
    color: '#FFF',
    fontWeight: '800',
    fontSize: 12,
  },
  lobbyJoinPill: {
    backgroundColor: COLORS.accentYellow,
    color: '#0D0D11',
    fontWeight: '900',
    fontSize: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: 'hidden',
  },
  leaderboardBox: {
    backgroundColor: COLORS.bgSurface,
    borderRadius: 22,
    padding: 12,
    borderWidth: 3,
    borderColor: '#000',
    gap: 8,
  },
  leaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#0D0D11',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: '#27272A',
  },
  leaderRank: {
    color: COLORS.accentYellow,
    fontWeight: '900',
    fontSize: 14,
    width: 30,
  },
  leaderHandle: {
    color: '#FFF',
    fontWeight: '900',
    fontSize: 13,
  },
  leaderMeta: {
    color: '#A1A1AA',
    fontWeight: '700',
    fontSize: 11,
  },
  leaderScore: {
    color: COLORS.accentLime,
    fontWeight: '900',
    fontSize: 14,
  },
  leaderTime: {
    color: COLORS.accentPink,
    fontWeight: '800',
    fontSize: 11,
  },
});
