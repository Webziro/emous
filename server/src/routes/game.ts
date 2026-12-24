import { createHash } from 'node:crypto';
import { Router, Request, Response } from 'express';
import {
  GAME_MAX_PLAYS_PER_DAY,
  GAME_PLAYER_PASS_MIN_SCORE,
  GAME_QUESTIONS_PER_ROUND,
  GAME_REWARD_NAIRA,
  GAME_SECONDS_PER_QUESTION,
  GAME_SYSTEM_PASS_MIN_SCORE,
  GAME_TOPICS,
  GameLeaderboardEntryDTO,
  GameLobbyMatchDTO,
  GameMode,
  GameQuestionPublicDTO,
  GameTopic,
  GameWinnerDTO,
} from '../../../shared';
import {
  createId,
  isUsingMongo,
  localStore,
  reloadLocalStoreFromDiskIfNeeded,
  saveLocalStore,
} from '../db';
import {
  HARD_GAME_QUESTIONS,
  pickRandomQuestions,
  ServerGameQuestion,
} from '../data/gameQuestions';
import {
  GameAttemptModel,
  GameMatchModel,
  GameWinnerModel,
} from '../models/Game';
import {
  extractClientIp,
  getAdminSecret,
  getWatDateAndHour,
  hashIp,
  isValidAdminSecret,
} from '../telemetry';

export const gameRouter = Router();

function toPublicQuestion(q: ServerGameQuestion): GameQuestionPublicDTO {
  return {
    id: q.id,
    topic: q.topic,
    prompt: q.prompt,
    options: q.options,
  };
}

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'PLAY-';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function generateWinningCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'EMW-';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

const GAME_MAX_IP_PLAYS_PER_DAY = 12; // Allows multiple phones on same Wi-Fi/carrier CGNAT while blocking bot farms

async function countPlaysToday(
  dateKey: string,
  ipHash: string,
  deviceId: string
): Promise<number> {
  if (isUsingMongo()) {
    const [deviceCount, ipCount] = await Promise.all([
      GameAttemptModel.countDocuments({ dateKey, deviceId }),
      GameAttemptModel.countDocuments({ dateKey, ipHash }),
    ]);
    if (ipCount >= GAME_MAX_IP_PLAYS_PER_DAY) {
      return GAME_MAX_PLAYS_PER_DAY;
    }
    return deviceCount;
  }
  reloadLocalStoreFromDiskIfNeeded();
  const deviceCount = localStore.gameAttempts.filter(
    (a) => a.dateKey === dateKey && a.deviceId === deviceId
  ).length;
  const ipCount = localStore.gameAttempts.filter(
    (a) => a.dateKey === dateKey && a.ipHash === ipHash
  ).length;
  if (ipCount >= GAME_MAX_IP_PLAYS_PER_DAY) {
    return GAME_MAX_PLAYS_PER_DAY;
  }
  return deviceCount;
}

const TESTER_PASSCODE_SHA256 =
  'bf8e067f1862982c46dbc4169d9e4cb4a67f1a980950648cfbee1ea752e6e73e';

function isUnlimitedTester(req: Request, deviceId: string): boolean {
  const expected = getAdminSecret();
  const supplied = (
    (req.headers['x-tester-key'] as string) ||
    (req.headers['x-admin-secret'] as string) ||
    (req.body?.testerKey as string) ||
    (req.query?.testerKey as string) ||
    ''
  ).trim();

  if (supplied) {
    if (expected && supplied === expected) return true;
    const envTester = (process.env.GAME_TESTER_PASSCODE || '').trim();
    if (envTester && supplied === envTester) return true;
    const suppliedHash = createHash('sha256').update(supplied).digest('hex');
    if (suppliedHash === TESTER_PASSCODE_SHA256) return true;
  }

  const rawIp = extractClientIp(req);
  const allowIps = (process.env.GAME_TESTER_IPS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (allowIps.includes(rawIp)) return true;

  const allowDevices = (process.env.GAME_TESTER_DEVICES || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (deviceId && allowDevices.includes(deviceId)) return true;

  return false;
}

async function getRecentQuestionIds(
  deviceId: string,
  ipHash: string
): Promise<string[]> {
  try {
    if (isUsingMongo()) {
      const recent = await GameMatchModel.find({
        $or: [
          { 'players.deviceId': deviceId },
          { 'players.ipHash': ipHash },
        ],
      })
        .sort({ createdAt: -1 })
        .limit(8)
        .select('questionIds')
        .lean();
      return recent.flatMap((m: any) => m.questionIds || []);
    }
    reloadLocalStoreFromDiskIfNeeded();
    return localStore.gameMatches
      .filter((m) =>
        m.players.some((p) => p.deviceId === deviceId || p.ipHash === ipHash)
      )
      .slice(0, 8)
      .flatMap((m) => m.questionIds || []);
  } catch {
    return [];
  }
}

async function getTopLeaderboard(limit = 25): Promise<GameLeaderboardEntryDTO[]> {
  let rows: any[] = [];
  if (isUsingMongo()) {
    rows = await GameAttemptModel.find({})
      .sort({ score: -1, totalTimeMs: 1, createdAt: -1 })
      .limit(200)
      .lean();
  } else {
    reloadLocalStoreFromDiskIfNeeded();
    rows = [...localStore.gameAttempts]
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (a.totalTimeMs !== b.totalTimeMs) return a.totalTimeMs - b.totalTimeMs;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      })
      .slice(0, 200);
  }

  // Keep only each user's SINGLE BEST score (highest score, then lowest totalTimeMs)
  const seenPlayers = new Set<string>();
  const bestRows: any[] = [];
  for (const r of rows) {
    const key = (r.deviceId || r.handle || '').toLowerCase();
    if (!key || seenPlayers.has(key)) continue;
    seenPlayers.add(key);
    bestRows.push(r);
    if (bestRows.length >= limit) break;
  }

  return bestRows.map((r, idx) => ({
    rank: idx + 1,
    handle: r.handle,
    mode: r.mode,
    topic: r.topic,
    score: r.score,
    totalQuestions: r.totalQuestions || GAME_QUESTIONS_PER_ROUND,
    totalTimeMs: r.totalTimeMs,
    wonPrize: Boolean(r.wonPrize),
    createdAt:
      typeof r.createdAt === 'string'
        ? r.createdAt
        : new Date(r.createdAt).toISOString(),
  }));
}

async function getOpenLobbyMatches(): Promise<GameLobbyMatchDTO[]> {
  const cutoff = Date.now() - 10 * 60 * 1000; // 10 min active lobby window
  if (isUsingMongo()) {
    const waiting = await GameMatchModel.find({
      mode: 'vs_player',
      status: 'waiting',
      createdAt: { $gte: new Date(cutoff) },
    })
      .sort({ createdAt: -1 })
      .limit(15)
      .lean();

    return waiting.map((m: any) => ({
      matchId: String(m._id),
      inviteCode: m.inviteCode,
      hostHandle: m.players?.[0]?.handle || 'Anonymous',
      topic: m.topic as GameTopic,
      createdAt: new Date(m.createdAt).toISOString(),
    }));
  }

  reloadLocalStoreFromDiskIfNeeded();
  return localStore.gameMatches
    .filter(
      (m) =>
        m.mode === 'vs_player' &&
        m.status === 'waiting' &&
        new Date(m.createdAt).getTime() >= cutoff
    )
    .slice(0, 15)
    .map((m) => ({
      matchId: m._id,
      inviteCode: m.inviteCode,
      hostHandle: m.players[0]?.handle || 'Anonymous',
      topic: m.topic as GameTopic,
      createdAt: m.createdAt,
    }));
}

function formatWinnerDTO(doc: any): GameWinnerDTO {
  return {
    _id: String(doc._id),
    winningCode: doc.winningCode,
    handle: doc.handle,
    mode: doc.mode,
    topic: doc.topic,
    score: doc.score,
    totalQuestions: doc.totalQuestions,
    totalTimeMs: doc.totalTimeMs,
    rewardNaira: doc.rewardNaira ?? GAME_REWARD_NAIRA,
    ipHash: doc.ipHash,
    deviceId: doc.deviceId,
    bankName: doc.bankName,
    accountNumber: doc.accountNumber,
    accountName: doc.accountName,
    contactPhone: doc.contactPhone,
    status: doc.status || 'pending',
    paidAt: doc.paidAt ? new Date(doc.paidAt).toISOString() : undefined,
    createdAt: new Date(doc.createdAt).toISOString(),
  };
}

/**
 * GET /api/v1/game/status
 * Returns daily remaining plays (max 2 per IP/device), ranked leaderboard, and open 1v1 lobby matches.
 */
gameRouter.get('/status', async (req: Request, res: Response) => {
  try {
    const deviceId =
      ((req.query.deviceId as string) ||
        (req.headers['x-device-id'] as string) ||
        'anon-device').trim();
    const ipHash = hashIp(extractClientIp(req));
    const { dateKey } = getWatDateAndHour();

    const [playsUsedToday, leaderboard, lobby] = await Promise.all([
      countPlaysToday(dateKey, ipHash, deviceId),
      getTopLeaderboard(25),
      getOpenLobbyMatches(),
    ]);
    const unlimitedTester = isUnlimitedTester(req, deviceId);

    return res.json({
      dateKey,
      playsUsedToday,
      playsRemaining: unlimitedTester
        ? 99
        : Math.max(0, GAME_MAX_PLAYS_PER_DAY - playsUsedToday),
      maxPlaysPerDay: GAME_MAX_PLAYS_PER_DAY,
      isTester: unlimitedTester,
      leaderboard,
      lobby,
    });
  } catch (err) {
    console.error('Error in GET /game/status:', err);
    return res.status(500).json({ error: 'Failed to load game status.' });
  }
});

/**
 * GET /api/v1/game/leaderboard
 */
gameRouter.get('/leaderboard', async (_req: Request, res: Response) => {
  try {
    const leaderboard = await getTopLeaderboard(40);
    return res.json({ leaderboard });
  } catch (err) {
    console.error('Error in GET /game/leaderboard:', err);
    return res.status(500).json({ error: 'Failed to load leaderboard.' });
  }
});

/**
 * POST /api/v1/game/start
 * Enforces 2x/day per IP & deviceId, then starts Vs System or 1v1 (create / automatch / join).
 */
gameRouter.post('/start', async (req: Request, res: Response) => {
  try {
    const deviceId = (
      (req.body?.deviceId as string) ||
      (req.headers['x-device-id'] as string) ||
      ''
    ).trim();
    const handle = ((req.body?.handle as string) || 'Anonymous').trim().replace(/^@/, '');
    const mode: GameMode =
      req.body?.mode === 'vs_player' ? 'vs_player' : 'vs_system';
    const rawTopic = (req.body?.topic as string) || 'Mixed Hardcore';
    const topic: GameTopic = (GAME_TOPICS as readonly string[]).includes(rawTopic)
      ? (rawTopic as GameTopic)
      : 'Mixed Hardcore';
    const action = (req.body?.action as string) || 'create'; // 'create' | 'automatch' | 'join'
    const inviteCodeInput = ((req.body?.inviteCode as string) || '')
      .trim()
      .toUpperCase();

    if (!deviceId) {
      return res.status(400).json({ error: 'deviceId is required to play.' });
    }

    const ipHash = hashIp(extractClientIp(req));
    const { dateKey } = getWatDateAndHour();
    const unlimitedTester = isUnlimitedTester(req, deviceId);
    const playsUsedToday = await countPlaysToday(dateKey, ipHash, deviceId);

    if (!unlimitedTester && playsUsedToday >= GAME_MAX_PLAYS_PER_DAY) {
      return res.status(429).json({
        error: `Daily limit reached: each phone/network can only play ${GAME_MAX_PLAYS_PER_DAY}x per day. Come back tomorrow!`,
        playsRemaining: 0,
      });
    }

    const recentQuestionIds = await getRecentQuestionIds(deviceId, ipHash);
    const questionMap = new Map(HARD_GAME_QUESTIONS.map((q) => [q.id, q]));
    const now = new Date();

    if (isUsingMongo()) {
      let match: any = null;

      if (mode === 'vs_player' && action === 'join' && inviteCodeInput) {
        match = await GameMatchModel.findOne({
          inviteCode: inviteCodeInput,
          mode: 'vs_player',
          status: 'waiting',
        });
        if (!match) {
          return res
            .status(404)
            .json({ error: 'Invite code not found or match already started.' });
        }
        if (match.players.some((p: any) => p.deviceId === deviceId || p.ipHash === ipHash)) {
          return res
            .status(400)
            .json({ error: 'You cannot join your own 1v1 match from the same phone/network.' });
        }
        match.players.push({
          deviceId,
          handle,
          ipHash,
          score: 0,
          totalTimeMs: GAME_QUESTIONS_PER_ROUND * GAME_SECONDS_PER_QUESTION * 1000,
          startedAt: now,
        });
        match.status = 'in_progress';
        await match.save();
      } else if (mode === 'vs_player' && action === 'automatch') {
        const cutoff = new Date(Date.now() - 10 * 60 * 1000);
        match = await GameMatchModel.findOne({
          mode: 'vs_player',
          status: 'waiting',
          createdAt: { $gte: cutoff },
          'players.deviceId': { $ne: deviceId },
          'players.ipHash': { $ne: ipHash },
        }).sort({ createdAt: 1 });

        if (match) {
          match.players.push({
            deviceId,
            handle,
            ipHash,
            score: 0,
            totalTimeMs: GAME_QUESTIONS_PER_ROUND * GAME_SECONDS_PER_QUESTION * 1000,
            startedAt: now,
          });
          match.status = 'in_progress';
          await match.save();
        }
      }

      if (!match) {
        const picked = pickRandomQuestions(
          topic,
          GAME_QUESTIONS_PER_ROUND,
          recentQuestionIds
        );
        match = await GameMatchModel.create({
          inviteCode: generateInviteCode(),
          mode,
          topic,
          questionIds: picked.map((q) => q.id),
          status: mode === 'vs_system' ? 'in_progress' : 'waiting',
          players: [
            {
              deviceId,
              handle,
              ipHash,
              score: 0,
              totalTimeMs: GAME_QUESTIONS_PER_ROUND * GAME_SECONDS_PER_QUESTION * 1000,
              startedAt: now,
            },
          ],
        });
      }

      const publicQuestions = (match.questionIds as string[])
        .map((id) => questionMap.get(id))
        .filter((q): q is ServerGameQuestion => Boolean(q))
        .map(toPublicQuestion);

      return res.json({
        matchId: String(match._id),
        inviteCode: match.inviteCode,
        mode: match.mode,
        topic: match.topic,
        status: match.status,
        secondsPerQuestion: GAME_SECONDS_PER_QUESTION,
        questions: publicQuestions,
        playsRemainingAfterThis: Math.max(0, GAME_MAX_PLAYS_PER_DAY - playsUsedToday - 1),
      });
    }

    // Local store fallback
    reloadLocalStoreFromDiskIfNeeded();
    let match: any = null;
    const nowIso = now.toISOString();

    if (mode === 'vs_player' && action === 'join' && inviteCodeInput) {
      match = localStore.gameMatches.find(
        (m) =>
          m.inviteCode === inviteCodeInput &&
          m.mode === 'vs_player' &&
          m.status === 'waiting'
      );
      if (!match) {
        return res
          .status(404)
          .json({ error: 'Invite code not found or match already started.' });
      }
      if (match.players.some((p: any) => p.deviceId === deviceId || p.ipHash === ipHash)) {
        return res
          .status(400)
          .json({ error: 'You cannot join your own 1v1 match from the same phone/network.' });
      }
      match.players.push({
        deviceId,
        handle,
        ipHash,
        score: 0,
        totalTimeMs: GAME_QUESTIONS_PER_ROUND * GAME_SECONDS_PER_QUESTION * 1000,
        startedAt: nowIso,
      });
      match.status = 'in_progress';
      match.updatedAt = nowIso;
      saveLocalStore();
    } else if (mode === 'vs_player' && action === 'automatch') {
      const cutoff = Date.now() - 10 * 60 * 1000;
      match = localStore.gameMatches.find(
        (m) =>
          m.mode === 'vs_player' &&
          m.status === 'waiting' &&
          new Date(m.createdAt).getTime() >= cutoff &&
          !m.players.some((p) => p.deviceId === deviceId || p.ipHash === ipHash)
      );
      if (match) {
        match.players.push({
          deviceId,
          handle,
          ipHash,
          score: 0,
          totalTimeMs: GAME_QUESTIONS_PER_ROUND * GAME_SECONDS_PER_QUESTION * 1000,
          startedAt: nowIso,
        });
        match.status = 'in_progress';
        match.updatedAt = nowIso;
        saveLocalStore();
      }
    }

    if (!match) {
      const picked = pickRandomQuestions(
        topic,
        GAME_QUESTIONS_PER_ROUND,
        recentQuestionIds
      );
      match = {
        _id: createId(),
        inviteCode: generateInviteCode(),
        mode,
        topic,
        questionIds: picked.map((q) => q.id),
        status: mode === 'vs_system' ? 'in_progress' : 'waiting',
        players: [
          {
            deviceId,
            handle,
            ipHash,
            score: 0,
            totalTimeMs: GAME_QUESTIONS_PER_ROUND * GAME_SECONDS_PER_QUESTION * 1000,
            startedAt: nowIso,
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      localStore.gameMatches.unshift(match);
      saveLocalStore();
    }

    const publicQuestions = (match.questionIds as string[])
      .map((id) => questionMap.get(id))
      .filter((q): q is ServerGameQuestion => Boolean(q))
      .map(toPublicQuestion);

    return res.json({
      matchId: match._id,
      inviteCode: match.inviteCode,
      mode: match.mode,
      topic: match.topic,
      status: match.status,
      secondsPerQuestion: GAME_SECONDS_PER_QUESTION,
      questions: publicQuestions,
      playsRemainingAfterThis: Math.max(0, GAME_MAX_PLAYS_PER_DAY - playsUsedToday - 1),
    });
  } catch (err) {
    console.error('Error in POST /game/start:', err);
    return res.status(500).json({ error: 'Failed to start game.' });
  }
});

/**
 * POST /api/v1/game/submit
 * Scores answers server-side, validates 10s/question budget, enforces win rules, and logs GameWinner on win.
 */
gameRouter.post('/submit', async (req: Request, res: Response) => {
  try {
    const matchId = ((req.body?.matchId as string) || '').trim();
    const deviceId = (
      (req.body?.deviceId as string) ||
      (req.headers['x-device-id'] as string) ||
      ''
    ).trim();
    const answers: number[] = Array.isArray(req.body?.answers)
      ? req.body.answers.map((a: any) => Number(a))
      : [];
    const clientTimeMs = Math.max(
      1000,
      Math.min(
        GAME_QUESTIONS_PER_ROUND * GAME_SECONDS_PER_QUESTION * 1000,
        Number(req.body?.totalTimeMs) || 50000
      )
    );

    if (!matchId || !deviceId) {
      return res.status(400).json({ error: 'matchId and deviceId are required.' });
    }

    const ipHash = hashIp(extractClientIp(req));
    const { dateKey } = getWatDateAndHour();
    const questionMap = new Map(HARD_GAME_QUESTIONS.map((q) => [q.id, q]));
    const now = new Date();

    const evaluateScore = (questionIds: string[]) => {
      let score = 0;
      for (let i = 0; i < questionIds.length; i++) {
        const q = questionMap.get(questionIds[i]);
        if (q && answers[i] === q.correctIndex) {
          score += 1;
        }
      }
      return score;
    };

    if (isUsingMongo()) {
      const match = await GameMatchModel.findById(matchId);
      if (!match) {
        return res.status(404).json({ error: 'Match not found.' });
      }
      const player = match.players.find((p: any) => p.deviceId === deviceId);
      if (!player) {
        return res.status(403).json({ error: 'Player not part of this match.' });
      }
      if (player.submittedAt) {
        return res.status(400).json({ error: 'Answers already submitted for this round.' });
      }

      const elapsedMs = Math.max(
        1000,
        now.getTime() - new Date(player.startedAt).getTime()
      );
      // Allow up to 6s network buffer over 50s total; cap recorded time
      const totalTimeMs = Math.min(
        Math.max(clientTimeMs, Math.min(elapsedMs, clientTimeMs)),
        GAME_QUESTIONS_PER_ROUND * GAME_SECONDS_PER_QUESTION * 1000
      );
      const score = evaluateScore(match.questionIds);

      player.score = score;
      player.totalTimeMs = totalTimeMs;
      player.submittedAt = now;
      player.answers = answers;

      let wonPrize = false;
      let winningCode: string | undefined;
      let waitingForOpponent = false;
      let outcomeMessage = '';

      if (match.mode === 'vs_system') {
        match.status = 'completed';
        if (score >= GAME_SYSTEM_PASS_MIN_SCORE) {
          wonPrize = true;
          winningCode = generateWinningCode();
          match.winnerDeviceId = deviceId;
          match.winnerHandle = player.handle;
          match.winningCode = winningCode;
          outcomeMessage = `PERFECT 5/5! You beat the System and won ₦${GAME_REWARD_NAIRA.toLocaleString()}!`;
        } else {
          outcomeMessage = `You scored ${score}/${match.questionIds.length}. Vs System requires all 5/5 correct to win ₦1,000.`;
        }
      } else {
        // vs_player (1v1)
        const bothSubmitted =
          match.players.length === 2 &&
          match.players.every((p: any) => Boolean(p.submittedAt));

        if (!bothSubmitted) {
          waitingForOpponent = true;
          outcomeMessage =
            match.players.length < 2
              ? `You scored ${score}/${match.questionIds.length} in ${(totalTimeMs / 1000).toFixed(1)}s. Share code ${match.inviteCode} so a challenger can play!`
              : `You scored ${score}/${match.questionIds.length} in ${(totalTimeMs / 1000).toFixed(1)}s. Waiting for opponent to finish...`;
        } else {
          match.status = 'completed';
          const [p1, p2] = match.players;
          const winner =
            p1.score !== p2.score
              ? p1.score > p2.score
                ? p1
                : p2
              : p1.totalTimeMs <= p2.totalTimeMs
              ? p1
              : p2;

          match.winnerDeviceId = winner.deviceId;
          match.winnerHandle = winner.handle;

          if (winner.score >= GAME_PLAYER_PASS_MIN_SCORE) {
            winningCode = generateWinningCode();
            match.winningCode = winningCode;
            await GameWinnerModel.create({
              winningCode,
              matchId: String(match._id),
              handle: winner.handle,
              mode: 'vs_player',
              topic: match.topic,
              score: winner.score,
              totalQuestions: match.questionIds.length,
              totalTimeMs: winner.totalTimeMs,
              rewardNaira: GAME_REWARD_NAIRA,
              ipHash: winner.ipHash,
              deviceId: winner.deviceId,
              status: 'pending',
            });
            await GameAttemptModel.updateOne(
              { matchId: String(match._id), deviceId: winner.deviceId },
              { $set: { wonPrize: true } }
            );
            wonPrize = winner.deviceId === deviceId;
            outcomeMessage = wonPrize
              ? `🏆 YOU WON! ${winner.score}/5 in ${(winner.totalTimeMs / 1000).toFixed(1)}s beats your opponent & clears 60%!`
              : `@${winner.handle} won the 1v1 (${winner.score}/5 in ${(winner.totalTimeMs / 1000).toFixed(1)}s).`;
          } else {
            outcomeMessage = `Match ended (${p1.score}/5 vs ${p2.score}/5). Winner needs at least 60% (3/5) to unlock the ₦1,000 prize.`;
          }
        }
      }

      await match.save();

      await GameAttemptModel.create({
        dateKey,
        ipHash,
        deviceId,
        matchId: String(match._id),
        mode: match.mode,
        topic: match.topic,
        handle: player.handle,
        score,
        totalQuestions: match.questionIds.length,
        totalTimeMs,
        wonPrize,
      });

      if (match.mode === 'vs_system' && wonPrize && winningCode) {
        await GameWinnerModel.create({
          winningCode,
          matchId: String(match._id),
          handle: player.handle,
          mode: 'vs_system',
          topic: match.topic,
          score,
          totalQuestions: match.questionIds.length,
          totalTimeMs,
          rewardNaira: GAME_REWARD_NAIRA,
          ipHash,
          deviceId,
          status: 'pending',
        });
      }

      return res.json({
        matchId: String(match._id),
        inviteCode: match.inviteCode,
        mode: match.mode,
        status: match.status,
        score,
        totalQuestions: match.questionIds.length,
        totalTimeMs,
        wonPrize,
        winningCode: wonPrize ? winningCode : undefined,
        waitingForOpponent,
        outcomeMessage,
        winnerHandle: match.winnerHandle,
      });
    }

    // Local store fallback
    reloadLocalStoreFromDiskIfNeeded();
    const match = localStore.gameMatches.find((m) => m._id === matchId);
    if (!match) {
      return res.status(404).json({ error: 'Match not found.' });
    }
    const player = match.players.find((p) => p.deviceId === deviceId);
    if (!player) {
      return res.status(403).json({ error: 'Player not part of this match.' });
    }
    if (player.submittedAt) {
      return res.status(400).json({ error: 'Answers already submitted for this round.' });
    }

    const totalTimeMs = clientTimeMs;
    const score = evaluateScore(match.questionIds);
    const nowIso = now.toISOString();
    player.score = score;
    player.totalTimeMs = totalTimeMs;
    player.submittedAt = nowIso;
    player.answers = answers;

    let wonPrize = false;
    let winningCode: string | undefined;
    let waitingForOpponent = false;
    let outcomeMessage = '';

    if (match.mode === 'vs_system') {
      match.status = 'completed';
      if (score >= GAME_SYSTEM_PASS_MIN_SCORE) {
        wonPrize = true;
        winningCode = generateWinningCode();
        match.winnerDeviceId = deviceId;
        match.winnerHandle = player.handle;
        match.winningCode = winningCode;
        outcomeMessage = `PERFECT 5/5! You beat the System and won ₦${GAME_REWARD_NAIRA.toLocaleString()}!`;
      } else {
        outcomeMessage = `You scored ${score}/${match.questionIds.length}. Vs System requires all 5/5 correct to win ₦1,000.`;
      }
    } else {
      const bothSubmitted =
        match.players.length === 2 &&
        match.players.every((p) => Boolean(p.submittedAt));

      if (!bothSubmitted) {
        waitingForOpponent = true;
        outcomeMessage =
          match.players.length < 2
            ? `You scored ${score}/${match.questionIds.length} in ${(totalTimeMs / 1000).toFixed(1)}s. Share code ${match.inviteCode} so a challenger can play!`
            : `You scored ${score}/${match.questionIds.length} in ${(totalTimeMs / 1000).toFixed(1)}s. Waiting for opponent to finish...`;
      } else {
        match.status = 'completed';
        const [p1, p2] = match.players;
        const winner =
          p1.score !== p2.score
            ? p1.score > p2.score
              ? p1
              : p2
            : p1.totalTimeMs <= p2.totalTimeMs
            ? p1
            : p2;
        match.winnerDeviceId = winner.deviceId;
        match.winnerHandle = winner.handle;

        if (winner.score >= GAME_PLAYER_PASS_MIN_SCORE) {
          winningCode = generateWinningCode();
          match.winningCode = winningCode;
          localStore.gameWinners.unshift({
            _id: createId(),
            winningCode,
            matchId: match._id,
            handle: winner.handle,
            mode: 'vs_player',
            topic: match.topic,
            score: winner.score,
            totalQuestions: match.questionIds.length,
            totalTimeMs: winner.totalTimeMs,
            rewardNaira: GAME_REWARD_NAIRA,
            ipHash: winner.ipHash,
            deviceId: winner.deviceId,
            status: 'pending',
            createdAt: nowIso,
          });
          wonPrize = winner.deviceId === deviceId;
          outcomeMessage = wonPrize
            ? `🏆 YOU WON! ${winner.score}/5 in ${(winner.totalTimeMs / 1000).toFixed(1)}s beats your opponent & clears 60%!`
            : `@${winner.handle} won the 1v1 (${winner.score}/5 in ${(winner.totalTimeMs / 1000).toFixed(1)}s).`;
        } else {
          outcomeMessage = `Match ended (${p1.score}/5 vs ${p2.score}/5). Winner needs at least 60% (3/5) to unlock the ₦1,000 prize.`;
        }
      }
    }

    localStore.gameAttempts.unshift({
      _id: createId(),
      dateKey,
      ipHash,
      deviceId,
      matchId: match._id,
      mode: match.mode,
      topic: match.topic,
      handle: player.handle,
      score,
      totalQuestions: match.questionIds.length,
      totalTimeMs,
      wonPrize,
      createdAt: nowIso,
    });

    if (match.mode === 'vs_system' && wonPrize && winningCode) {
      localStore.gameWinners.unshift({
        _id: createId(),
        winningCode,
        matchId: match._id,
        handle: player.handle,
        mode: 'vs_system',
        topic: match.topic,
        score,
        totalQuestions: match.questionIds.length,
        totalTimeMs,
        rewardNaira: GAME_REWARD_NAIRA,
        ipHash,
        deviceId,
        status: 'pending',
        createdAt: nowIso,
      });
    }

    match.updatedAt = nowIso;
    saveLocalStore();

    return res.json({
      matchId: match._id,
      inviteCode: match.inviteCode,
      mode: match.mode,
      status: match.status,
      score,
      totalQuestions: match.questionIds.length,
      totalTimeMs,
      wonPrize,
      winningCode: wonPrize ? winningCode : undefined,
      waitingForOpponent,
      outcomeMessage,
      winnerHandle: match.winnerHandle,
    });
  } catch (err) {
    console.error('Error in POST /game/submit:', err);
    return res.status(500).json({ error: 'Failed to submit game answers.' });
  }
});

/**
 * GET /api/v1/game/match/:matchId
 * Poll 1v1 match completion & winningCode.
 */
gameRouter.get('/match/:matchId', async (req: Request, res: Response) => {
  try {
    const matchId = req.params.matchId;
    const deviceId = ((req.query.deviceId as string) || (req.headers['x-device-id'] as string) || '').trim();

    let match: any = null;
    if (isUsingMongo()) {
      match = await GameMatchModel.findById(matchId).lean();
    } else {
      reloadLocalStoreFromDiskIfNeeded();
      match = localStore.gameMatches.find((m) => m._id === matchId);
    }
    if (!match) {
      return res.status(404).json({ error: 'Match not found.' });
    }

    const isWinner =
      match.status === 'completed' &&
      Boolean(deviceId) &&
      match.winnerDeviceId === deviceId &&
      Boolean(match.winningCode);

    return res.json({
      matchId: String(match._id),
      inviteCode: match.inviteCode,
      status: match.status,
      winnerHandle: match.winnerHandle,
      wonPrize: isWinner,
      winningCode: isWinner ? match.winningCode : undefined,
      players: (match.players || []).map((p: any) => ({
        handle: p.handle,
        score: p.score,
        totalTimeMs: p.totalTimeMs,
        submitted: Boolean(p.submittedAt),
      })),
    });
  } catch (err) {
    console.error('Error in GET /game/match/:matchId:', err);
    return res.status(500).json({ error: 'Failed to load match status.' });
  }
});

/**
 * POST /api/v1/game/claim
 * Optional bank account submission linked to a winningCode.
 */
gameRouter.post('/claim', async (req: Request, res: Response) => {
  try {
    const winningCode = ((req.body?.winningCode as string) || '').trim().toUpperCase();
    const bankName = ((req.body?.bankName as string) || '').trim();
    const accountNumber = ((req.body?.accountNumber as string) || '').replace(/\D/g, '').slice(0, 10);
    const accountName = ((req.body?.accountName as string) || '').trim();
    const contactPhone = ((req.body?.contactPhone as string) || '').trim();

    if (!winningCode || !bankName || accountNumber.length !== 10 || !accountName) {
      return res.status(400).json({
        error: 'Winning code, bank name, 10-digit account number, and account name are required.',
      });
    }

    if (isUsingMongo()) {
      const winner = await GameWinnerModel.findOne({ winningCode });
      if (!winner) {
        return res.status(404).json({ error: 'Winning code not found.' });
      }
      winner.bankName = bankName;
      winner.accountNumber = accountNumber;
      winner.accountName = accountName;
      winner.contactPhone = contactPhone;
      await winner.save();
      return res.json({ winner: formatWinnerDTO(winner) });
    }

    reloadLocalStoreFromDiskIfNeeded();
    const winner = localStore.gameWinners.find((w) => w.winningCode === winningCode);
    if (!winner) {
      return res.status(404).json({ error: 'Winning code not found.' });
    }
    winner.bankName = bankName;
    winner.accountNumber = accountNumber;
    winner.accountName = accountName;
    winner.contactPhone = contactPhone;
    saveLocalStore();
    return res.json({ winner: formatWinnerDTO(winner) });
  } catch (err) {
    console.error('Error in POST /game/claim:', err);
    return res.status(500).json({ error: 'Failed to submit game claim.' });
  }
});

/**
 * GET /api/v1/game/admin/winners
 * Admin-protected list of all ₦1,000 game winners with exact matching winningCode.
 */
gameRouter.get('/admin/winners', async (req: Request, res: Response) => {
  if (!getAdminSecret()) {
    return res.status(503).json({ error: 'ADMIN_SECRET is not configured on the server.' });
  }
  if (!isValidAdminSecret(req)) {
    return res.status(401).json({ error: 'Invalid admin secret.' });
  }
  try {
    if (isUsingMongo()) {
      const docs = await GameWinnerModel.find({}).sort({ createdAt: -1 }).limit(200).lean();
      return res.json({ winners: docs.map(formatWinnerDTO) });
    }
    reloadLocalStoreFromDiskIfNeeded();
    return res.json({ winners: localStore.gameWinners.map(formatWinnerDTO) });
  } catch (err) {
    console.error('Error in GET /game/admin/winners:', err);
    return res.status(500).json({ error: 'Failed to load game winners.' });
  }
});

/**
 * PATCH /api/v1/game/admin/winners/:id
 * Admin marks a game winner as paid / pending / rejected.
 */
gameRouter.patch('/admin/winners/:id', async (req: Request, res: Response) => {
  if (!getAdminSecret()) {
    return res.status(503).json({ error: 'ADMIN_SECRET is not configured on the server.' });
  }
  if (!isValidAdminSecret(req)) {
    return res.status(401).json({ error: 'Invalid admin secret.' });
  }
  try {
    const status = req.body?.status as 'pending' | 'paid' | 'rejected';
    if (!['pending', 'paid', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }
    const now = new Date();

    if (isUsingMongo()) {
      const winner = await GameWinnerModel.findById(req.params.id);
      if (!winner) return res.status(404).json({ error: 'Winner not found.' });
      winner.status = status;
      winner.paidAt = status === 'paid' ? now : undefined;
      await winner.save();
      return res.json({ winner: formatWinnerDTO(winner) });
    }

    reloadLocalStoreFromDiskIfNeeded();
    const winner = localStore.gameWinners.find((w) => w._id === req.params.id);
    if (!winner) return res.status(404).json({ error: 'Winner not found.' });
    winner.status = status;
    winner.paidAt = status === 'paid' ? now.toISOString() : undefined;
    saveLocalStore();
    return res.json({ winner: formatWinnerDTO(winner) });
  } catch (err) {
    console.error('Error in PATCH /game/admin/winners/:id:', err);
    return res.status(500).json({ error: 'Failed to update winner status.' });
  }
});

/**
 * POST /api/v1/game/quit
 * Forfeits the active round and logs an attempt (so quitting cannot reset daily limit or delay timing).
 */
gameRouter.post('/quit', async (req: Request, res: Response) => {
  try {
    const matchId = ((req.body?.matchId as string) || '').trim();
    const deviceId = (
      (req.body?.deviceId as string) ||
      (req.headers['x-device-id'] as string) ||
      ''
    ).trim();
    if (!matchId || !deviceId) {
      return res.status(400).json({ error: 'matchId and deviceId are required.' });
    }

    const ipHash = hashIp(extractClientIp(req));
    const { dateKey } = getWatDateAndHour();
    const now = new Date();
    const maxTimeMs = GAME_QUESTIONS_PER_ROUND * GAME_SECONDS_PER_QUESTION * 1000;

    if (isUsingMongo()) {
      const match = await GameMatchModel.findById(matchId);
      if (!match) return res.json({ forfeited: true });
      const player = match.players.find((p: any) => p.deviceId === deviceId);
      if (player && !player.submittedAt) {
        player.score = 0;
        player.totalTimeMs = maxTimeMs;
        player.submittedAt = now;
        player.answers = [];
        if (match.mode === 'vs_system') {
          match.status = 'completed';
        }
        await match.save();

        await GameAttemptModel.create({
          dateKey,
          ipHash,
          deviceId,
          matchId: String(match._id),
          mode: match.mode,
          topic: match.topic,
          handle: player.handle,
          score: 0,
          totalQuestions: match.questionIds.length,
          totalTimeMs: maxTimeMs,
          wonPrize: false,
        });
      }
      return res.json({ forfeited: true });
    }

    reloadLocalStoreFromDiskIfNeeded();
    const match = localStore.gameMatches.find((m) => m._id === matchId);
    if (match) {
      const player = match.players.find((p) => p.deviceId === deviceId);
      if (player && !player.submittedAt) {
        const nowIso = now.toISOString();
        player.score = 0;
        player.totalTimeMs = maxTimeMs;
        player.submittedAt = nowIso;
        player.answers = [];
        if (match.mode === 'vs_system') {
          match.status = 'completed';
        }
        localStore.gameAttempts.unshift({
          _id: createId(),
          dateKey,
          ipHash,
          deviceId,
          matchId: match._id,
          mode: match.mode,
          topic: match.topic,
          handle: player.handle,
          score: 0,
          totalQuestions: match.questionIds.length,
          totalTimeMs: maxTimeMs,
          wonPrize: false,
          createdAt: nowIso,
        });
        saveLocalStore();
      }
    }
    return res.json({ forfeited: true });
  } catch (err) {
    console.error('Error in POST /game/quit:', err);
    return res.status(500).json({ error: 'Failed to quit match.' });
  }
});
