import { randomBytes, randomUUID } from 'crypto';
import type { IncomingMessage } from 'http';
import { WebSocket, WebSocketServer } from 'ws';
import type { Server as HttpServer } from 'http';

export type RoomStatus = 'recruiting' | 'gameSelect' | 'gameLobby' | 'playing' | 'result';

export interface RoomMember {
  clientToken: string;
  seatIndex: number;
  name: string;
  isHost: boolean;
  connected: boolean;
  disconnectedAt: number | null;
}

export interface GameConfigPayload {
  registeredPlayers: string[];
  cpuLevels: number[];
  rules: Record<string, unknown>;
  boardView?: 'title' | 'settings';
}

export interface MatchActionRecord {
  seq: number;
  seatIndex: number;
  actionType: string;
  payload: unknown;
  isCpuAction: boolean;
}

export interface MatchState {
  matchId: string;
  gameId: string;
  seed: number;
  seq: number;
  activeTurnSeat: number;
  totalSeats: number;
  config: GameConfigPayload;
  snapshot: {
    seq: number;
    activeTurnSeat: number;
    data: unknown;
  } | null;
  actions: MatchActionRecord[];
}

export interface EndScoresPayload {
  gameId: string;
  scores: Array<{ name: string; points: number; unit?: string }>;
  lowestScoreWins?: boolean;
  winnerMessage?: string;
}

export interface Room {
  roomId: string;
  roomName: string;
  passcode: string;
  status: RoomStatus;
  recruitmentClosed: boolean;
  hostToken: string;
  members: RoomMember[];
  selectedGenre: string;
  activeGameId: string | null;
  gameConfig: GameConfigPayload | null;
  match: MatchState | null;
  endScores: EndScoresPayload | null;
  createdAt: number;
  updatedAt: number;
}

interface SocketSession {
  roomId: string;
  clientToken: string;
}

const MAX_ROOM_MEMBERS = 6;
const ROOM_CLEANUP_IDLE_MS = 15 * 60 * 1000;
const HEARTBEAT_INTERVAL_MS = 20 * 1000;

const GAME_CAPACITY: Record<string, { min: number; max: number; defaultCpuWhenSingle?: number[] }> = {
  blackjack: { min: 1, max: 6, defaultCpuWhenSingle: [1, 2, 3] },
  concentration: { min: 2, max: 4, defaultCpuWhenSingle: [3] },
  pigstail: { min: 2, max: 4, defaultCpuWhenSingle: [3] },
  reversi: { min: 2, max: 2, defaultCpuWhenSingle: [3] },
  nip: { min: 2, max: 2, defaultCpuWhenSingle: [3] },
  checkers: { min: 2, max: 2, defaultCpuWhenSingle: [3] },
  hasamishogi: { min: 2, max: 2, defaultCpuWhenSingle: [3] },
  yacht: { min: 1, max: 4, defaultCpuWhenSingle: [] },
  shutbox: { min: 1, max: 4, defaultCpuWhenSingle: [] },
  dotsandboxes: { min: 2, max: 4, defaultCpuWhenSingle: [3] },
};

function normalizeRoomInput(raw: unknown, maxLen = 24): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > maxLen) return '';
  return trimmed;
}

function normalizePlayerName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, 16);
}

function randomSeedUint32(): number {
  return randomBytes(4).readUInt32BE(0) || 1;
}

export function attachMultiplayerServer(httpServer: HttpServer): void {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  const rooms = new Map<string, Room>();
  const roomIdByName = new Map<string, string>();
  const socketToSession = new Map<WebSocket, SocketSession>();
  const tokenToSocket = new Map<string, WebSocket>();
  const aliveSockets = new WeakSet<WebSocket>();

  function sendJson(ws: WebSocket | undefined, message: Record<string, unknown>): void {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    try {
      ws.send(JSON.stringify(message));
    } catch {
      // Ignore closed/broken socket write
    }
  }

  function sanitizeRoomForClient(room: Room, recipientToken?: string) {
    const me = recipientToken
      ? room.members.find((m) => m.clientToken === recipientToken) || null
      : null;

    return {
      roomId: room.roomId,
      roomName: room.roomName,
      passcode: me?.isHost ? room.passcode : undefined,
      status: room.status,
      recruitmentClosed: room.recruitmentClosed,
      selectedGenre: room.selectedGenre,
      activeGameId: room.activeGameId,
      gameConfig: room.gameConfig,
      endScores: room.endScores,
      members: room.members.map((m) => ({
        seatIndex: m.seatIndex,
        name: m.name,
        isHost: m.isHost,
        connected: m.connected,
      })),
      match: room.match
        ? {
            matchId: room.match.matchId,
            gameId: room.match.gameId,
            seed: room.match.seed,
            seq: room.match.seq,
            activeTurnSeat: room.match.activeTurnSeat,
            totalSeats: room.match.totalSeats,
            config: room.match.config,
            snapshot: room.match.snapshot,
            actions: room.match.actions,
          }
        : null,
      me: me
        ? {
            clientToken: me.clientToken,
            seatIndex: me.seatIndex,
            name: me.name,
            isHost: me.isHost,
          }
        : null,
    };
  }

  function broadcastRoomState(room: Room, extra?: Record<string, unknown>): void {
    room.updatedAt = Date.now();
    for (const member of room.members) {
      const ws = tokenToSocket.get(member.clientToken);
      if (ws && ws.readyState === WebSocket.OPEN) {
        sendJson(ws, {
          type: 'room_state',
          room: sanitizeRoomForClient(room, member.clientToken),
          ...(extra || {}),
        });
      }
    }
  }

  function broadcastEvent(room: Room, type: string, payload: Record<string, unknown> = {}): void {
    room.updatedAt = Date.now();
    for (const member of room.members) {
      const ws = tokenToSocket.get(member.clientToken);
      if (ws && ws.readyState === WebSocket.OPEN) {
        sendJson(ws, {
          type,
          ...payload,
        });
      }
    }
  }

  function getSessionContext(ws: WebSocket): { room: Room; member: RoomMember } | null {
    const sess = socketToSession.get(ws);
    if (!sess) return null;
    const room = rooms.get(sess.roomId);
    if (!room) return null;
    const member = room.members.find((m) => m.clientToken === sess.clientToken);
    if (!member) return null;
    return { room, member };
  }

  function buildGameConfigForRoom(room: Room, gameId: string, incoming?: Partial<GameConfigPayload>): GameConfigPayload {
    const cap = GAME_CAPACITY[gameId] || { min: 1, max: 4, defaultCpuWhenSingle: [] };
    const humanNames = room.members.map((m) => m.name).slice(0, cap.max);
    const maxCpus = Math.max(0, cap.max - humanNames.length);
    let cpuLevels: number[] = [];

    if (Array.isArray(incoming?.cpuLevels)) {
      cpuLevels = incoming.cpuLevels
        .slice(0, maxCpus)
        .map((lv) => Math.max(1, Math.min(5, Number(lv) || 3)));
    } else if (humanNames.length === 1 && Array.isArray(cap.defaultCpuWhenSingle)) {
      cpuLevels = cap.defaultCpuWhenSingle.slice(0, maxCpus);
    }

    const rules = incoming?.rules && typeof incoming.rules === 'object' ? { ...incoming.rules } : {};
    const boardView = incoming?.boardView === 'settings' ? 'settings' : 'title';

    return {
      registeredPlayers: humanNames,
      cpuLevels,
      rules,
      boardView,
    };
  }

  function createSeededRngServer(seed: number): () => number {
    let a = (Number(seed) >>> 0) || 1;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function computeInitialTurnSeat(gameId: string, config: GameConfigPayload, seed: number): number {
    // 2-player board games with selectedFirst can start on seat 1
    if (['reversi', 'nip', 'checkers', 'hasamishogi'].includes(gameId)) {
      const selectedFirst = String(config.rules?.selectedFirst || 'p1');
      if (selectedFirst === 'p2') return 1;
      if (selectedFirst === 'rand') {
        const bit = ((seed >>> 16) ^ seed) & 1;
        return bit;
      }
      return 0;
    }
    if (['dotsandboxes', 'concentration', 'pigstail'].includes(gameId)) {
      if (String(config.rules?.turnOrder || 'seq') === 'rand') {
        const count = Math.min(4, Math.max(2, config.registeredPlayers.length + config.cpuLevels.length));
        const indices = Array.from({ length: count }, (_, i) => i);
        const rng = createSeededRngServer(seed);
        for (let i = indices.length - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          const tmp = indices[i];
          indices[i] = indices[j];
          indices[j] = tmp;
        }
        return indices[0] ?? 0;
      }
      return 0;
    }
    return 0;
  }

  function handleDisconnect(ws: WebSocket): void {
    const sess = socketToSession.get(ws);
    if (!sess) return;
    socketToSession.delete(ws);

    const existingWs = tokenToSocket.get(sess.clientToken);
    if (existingWs === ws) {
      tokenToSocket.delete(sess.clientToken);
    } else {
      // Newer socket already replaced this one
      return;
    }

    const room = rooms.get(sess.roomId);
    if (!room) return;
    const member = room.members.find((m) => m.clientToken === sess.clientToken);
    if (!member) return;

    member.connected = false;
    member.disconnectedAt = Date.now();
    broadcastRoomState(room);
  }

  function removeMemberFromRecruitingRoom(room: Room, member: RoomMember): void {
    if (member.isHost) {
      broadcastEvent(room, 'room_closed', {
        reason: 'ホストがルームを解散しました。',
      });
      for (const m of room.members) {
        const mWs = tokenToSocket.get(m.clientToken);
        if (mWs) {
          socketToSession.delete(mWs);
          tokenToSocket.delete(m.clientToken);
        }
      }
      rooms.delete(room.roomId);
      roomIdByName.delete(room.roomName);
      return;
    }

    room.members = room.members
      .filter((m) => m.clientToken !== member.clientToken)
      .map((m, idx) => ({ ...m, seatIndex: idx }));
    broadcastRoomState(room);
  }

  // Cleanup abandoned rooms periodically
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [roomId, room] of rooms.entries()) {
      const anyConnected = room.members.some((m) => m.connected);
      if (!anyConnected && now - room.updatedAt > ROOM_CLEANUP_IDLE_MS) {
        rooms.delete(roomId);
        roomIdByName.delete(room.roomName);
      }
    }
  }, 60 * 1000);
  cleanupTimer.unref();

  const heartbeatTimer = setInterval(() => {
    for (const ws of wss.clients) {
      if (!aliveSockets.has(ws)) {
        ws.terminate();
        continue;
      }
      aliveSockets.delete(ws);
      ws.ping();
    }
  }, HEARTBEAT_INTERVAL_MS);
  heartbeatTimer.unref();

  wss.on('connection', (ws: WebSocket, _req: IncomingMessage) => {
    aliveSockets.add(ws);
    ws.on('pong', () => {
      aliveSockets.add(ws);
    });

    ws.on('close', () => {
      handleDisconnect(ws);
    });

    ws.on('message', (rawData) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawData.toString()) as Record<string, unknown>;
      } catch {
        sendJson(ws, { type: 'error', code: 'INVALID_JSON', message: '通信データの形式が不正です。' });
        return;
      }

      const type = String(msg.type || '');
      if (type === 'ping') {
        sendJson(ws, { type: 'pong' });
        return;
      }

      if (type === 'create_room') {
        const roomName = normalizeRoomInput(msg.roomName, 24);
        const passcode = normalizeRoomInput(msg.passcode, 24);
        const playerName = normalizePlayerName(msg.playerName, 'プレイヤー1');

        if (!roomName) {
          sendJson(ws, { type: 'error', code: 'INVALID_ROOM_NAME', message: 'ルーム名を入力してください（1〜24文字）。' });
          return;
        }
        if (!passcode) {
          sendJson(ws, { type: 'error', code: 'INVALID_PASSCODE', message: 'あいことばを入力してください（1〜24文字）。' });
          return;
        }
        if (roomIdByName.has(roomName)) {
          const existing = rooms.get(roomIdByName.get(roomName)!);
          const anyConnected = existing ? existing.members.some((m) => m.connected) : false;
          if (existing && anyConnected) {
            sendJson(ws, { type: 'error', code: 'ROOM_EXISTS', message: '同じルーム名がすでに使われています。別の名前を入力してください。' });
            return;
          }
          if (existing) {
            rooms.delete(existing.roomId);
            roomIdByName.delete(existing.roomName);
          }
        }

        // Detach prior session if socket was already bound
        handleDisconnect(ws);

        const roomId = randomUUID();
        const clientToken = randomUUID();
        const hostMember: RoomMember = {
          clientToken,
          seatIndex: 0,
          name: playerName,
          isHost: true,
          connected: true,
          disconnectedAt: null,
        };

        const room: Room = {
          roomId,
          roomName,
          passcode,
          status: 'recruiting',
          recruitmentClosed: false,
          hostToken: clientToken,
          members: [hostMember],
          selectedGenre: 'board',
          activeGameId: null,
          gameConfig: null,
          match: null,
          endScores: null,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };

        rooms.set(roomId, room);
        roomIdByName.set(roomName, roomId);
        socketToSession.set(ws, { roomId, clientToken });
        tokenToSocket.set(clientToken, ws);

        sendJson(ws, {
          type: 'session_ready',
          resumed: false,
          room: sanitizeRoomForClient(room, clientToken),
        });
        return;
      }

      if (type === 'join_room') {
        const roomName = normalizeRoomInput(msg.roomName, 24);
        const passcode = normalizeRoomInput(msg.passcode, 24);
        const preferredToken = typeof msg.clientToken === 'string' ? msg.clientToken : '';

        if (!roomName || !passcode) {
          sendJson(ws, { type: 'error', code: 'INVALID_CREDENTIALS', message: 'ルーム名とあいことばを入力してください。' });
          return;
        }

        const roomId = roomIdByName.get(roomName);
        const room = roomId ? rooms.get(roomId) : undefined;
        if (!room) {
          sendJson(ws, { type: 'error', code: 'ROOM_NOT_FOUND', message: '指定されたルームが見つかりません。' });
          return;
        }
        if (room.passcode !== passcode) {
          sendJson(ws, { type: 'error', code: 'WRONG_PASSCODE', message: 'あいことばが正しくありません。' });
          return;
        }

        // Allow same-token rejoin even if recruitment closed
        if (preferredToken) {
          const existingMember = room.members.find((m) => m.clientToken === preferredToken);
          if (existingMember) {
            const oldWs = tokenToSocket.get(existingMember.clientToken);
            if (oldWs && oldWs !== ws) {
              socketToSession.delete(oldWs);
            }
            existingMember.connected = true;
            existingMember.disconnectedAt = null;
            socketToSession.set(ws, { roomId: room.roomId, clientToken: existingMember.clientToken });
            tokenToSocket.set(existingMember.clientToken, ws);
            sendJson(ws, {
              type: 'session_ready',
              resumed: true,
              room: sanitizeRoomForClient(room, existingMember.clientToken),
            });
            broadcastRoomState(room);
            return;
          }
        }

        if (room.recruitmentClosed || room.status !== 'recruiting') {
          sendJson(ws, { type: 'error', code: 'RECRUITMENT_CLOSED', message: 'このルームはすでに募集を締め切っています。' });
          return;
        }
        if (room.members.length >= MAX_ROOM_MEMBERS) {
          sendJson(ws, { type: 'error', code: 'ROOM_FULL', message: 'ルームが満員のため参加できません。' });
          return;
        }

        handleDisconnect(ws);

        const nextSeatIndex = room.members.length;
        const playerName = normalizePlayerName(msg.playerName, `プレイヤー${nextSeatIndex + 1}`);
        const clientToken = randomUUID();
        const guestMember: RoomMember = {
          clientToken,
          seatIndex: nextSeatIndex,
          name: playerName,
          isHost: false,
          connected: true,
          disconnectedAt: null,
        };

        room.members.push(guestMember);
        socketToSession.set(ws, { roomId: room.roomId, clientToken });
        tokenToSocket.set(clientToken, ws);

        sendJson(ws, {
          type: 'session_ready',
          resumed: false,
          room: sanitizeRoomForClient(room, clientToken),
        });
        broadcastRoomState(room, { toast: `${guestMember.name} がルームに参加しました。` });
        return;
      }

      if (type === 'resume_session') {
        const roomId = typeof msg.roomId === 'string' ? msg.roomId : '';
        const clientToken = typeof msg.clientToken === 'string' ? msg.clientToken : '';
        const room = rooms.get(roomId);
        const member = room?.members.find((m) => m.clientToken === clientToken);

        if (!room || !member) {
          sendJson(ws, { type: 'session_expired', message: '前回のルームセッションは終了しています。' });
          return;
        }

        const oldWs = tokenToSocket.get(clientToken);
        if (oldWs && oldWs !== ws) {
          socketToSession.delete(oldWs);
        }
        member.connected = true;
        member.disconnectedAt = null;
        socketToSession.set(ws, { roomId: room.roomId, clientToken });
        tokenToSocket.set(clientToken, ws);

        sendJson(ws, {
          type: 'session_ready',
          resumed: true,
          room: sanitizeRoomForClient(room, clientToken),
        });
        broadcastRoomState(room);
        return;
      }

      const ctx = getSessionContext(ws);
      if (!ctx) {
        sendJson(ws, { type: 'error', code: 'NOT_IN_ROOM', message: 'ルームに接続されていません。' });
        return;
      }
      const { room, member } = ctx;

      if (type === 'leave_room') {
        socketToSession.delete(ws);
        tokenToSocket.delete(member.clientToken);
        if (!room.recruitmentClosed) {
          removeMemberFromRecruitingRoom(room, member);
        } else {
          member.connected = false;
          member.disconnectedAt = Date.now();
          broadcastRoomState(room);
        }
        sendJson(ws, { type: 'left_room' });
        return;
      }

      // Host-only lifecycle controls
      if (type === 'disband_room') {
        if (!member.isHost) {
          sendJson(ws, { type: 'error', code: 'HOST_ONLY', message: 'この操作はホストのみ実行できます。' });
          return;
        }
        broadcastEvent(room, 'room_closed', { reason: 'ホストが通信対戦を終了しました。' });
        for (const m of room.members) {
          const mWs = tokenToSocket.get(m.clientToken);
          if (mWs) {
            socketToSession.delete(mWs);
            tokenToSocket.delete(m.clientToken);
          }
        }
        rooms.delete(room.roomId);
        roomIdByName.delete(room.roomName);
        return;
      }

      if (type === 'close_recruitment') {
        if (!member.isHost) {
          sendJson(ws, { type: 'error', code: 'HOST_ONLY', message: '募集を締め切れるのはホストのみです。' });
          return;
        }
        room.recruitmentClosed = true;
        room.status = 'gameSelect';
        room.activeGameId = null;
        room.match = null;
        room.endScores = null;
        broadcastRoomState(room, {
          toast: '募集を締め切りました。ホストがゲームを選択してください。',
        });
        return;
      }

      if (type === 'select_genre') {
        if (!member.isHost) {
          sendJson(ws, { type: 'error', code: 'HOST_ONLY', message: 'ジャンル切替はホストのみ操作できます。' });
          return;
        }
        if (typeof msg.genre === 'string' && ['trump', 'board', 'dice', 'paper'].includes(msg.genre)) {
          room.selectedGenre = msg.genre;
          broadcastRoomState(room);
        }
        return;
      }

      if (type === 'select_game') {
        if (!member.isHost) {
          sendJson(ws, { type: 'error', code: 'HOST_ONLY', message: 'ゲーム選択はホストのみ操作できます。' });
          return;
        }
        const gameId = typeof msg.gameId === 'string' ? msg.gameId : '';
        if (!GAME_CAPACITY[gameId]) {
          sendJson(ws, { type: 'error', code: 'INVALID_GAME', message: '無効なゲームIDです。' });
          return;
        }
        if (typeof msg.genre === 'string' && ['trump', 'board', 'dice', 'paper'].includes(msg.genre)) {
          room.selectedGenre = msg.genre;
        }
        room.activeGameId = gameId;
        room.status = 'gameLobby';
        room.match = null;
        room.endScores = null;
        room.gameConfig = buildGameConfigForRoom(room, gameId);
        broadcastRoomState(room);
        return;
      }

      if (type === 'back_to_game_select') {
        if (!member.isHost) {
          sendJson(ws, { type: 'error', code: 'HOST_ONLY', message: 'ゲーム選択へ戻る操作はホストのみ可能です。' });
          return;
        }
        room.status = 'gameSelect';
        room.activeGameId = null;
        room.match = null;
        room.endScores = null;
        broadcastRoomState(room, {
          toast: typeof msg.toast === 'string' ? msg.toast : undefined,
        });
        return;
      }

      if (type === 'update_game_config') {
        if (!member.isHost) {
          sendJson(ws, { type: 'error', code: 'HOST_ONLY', message: '設定変更はホストのみ操作できます。' });
          return;
        }
        const gameId = typeof msg.gameId === 'string' ? msg.gameId : room.activeGameId || '';
        if (!gameId || !GAME_CAPACITY[gameId]) return;
        const incomingConfig = (msg.config && typeof msg.config === 'object' ? msg.config : {}) as Partial<GameConfigPayload>;
        room.gameConfig = buildGameConfigForRoom(room, gameId, incomingConfig);
        broadcastRoomState(room, {
          toast: typeof msg.toast === 'string' ? msg.toast : undefined,
        });
        return;
      }

      if (type === 'start_game' || type === 'play_again') {
        if (!member.isHost) {
          sendJson(ws, { type: 'error', code: 'HOST_ONLY', message: 'ゲームの開始・再戦はホストのみ操作できます。' });
          return;
        }
        const gameId = typeof msg.gameId === 'string' ? msg.gameId : room.activeGameId || '';
        if (!gameId || !GAME_CAPACITY[gameId]) return;
        const incomingConfig = (msg.config && typeof msg.config === 'object' ? msg.config : room.gameConfig || {}) as Partial<GameConfigPayload>;
        const config = buildGameConfigForRoom(room, gameId, incomingConfig);
        room.activeGameId = gameId;
        room.gameConfig = config;
        room.status = 'playing';
        room.endScores = null;

        const seed = randomSeedUint32();
        const totalSeats = config.registeredPlayers.length + config.cpuLevels.length;
        const activeTurnSeat = computeInitialTurnSeat(gameId, config, seed);

        room.match = {
          matchId: randomUUID(),
          gameId,
          seed,
          seq: 0,
          activeTurnSeat,
          totalSeats,
          config,
          snapshot: null,
          actions: [],
        };

        broadcastRoomState(room, {
          eventKind: type === 'play_again' ? 'match_restarted' : 'match_started',
        });
        return;
      }

      if (type === 'quit_game') {
        if (!member.isHost) {
          sendJson(ws, { type: 'error', code: 'HOST_ONLY', message: 'ゲーム終了はホストのみ操作できます。' });
          return;
        }
        const target = msg.target === 'gameLobby' ? 'gameLobby' : 'gameSelect';
        room.match = null;
        room.endScores = null;
        if (target === 'gameSelect') {
          room.status = 'gameSelect';
          room.activeGameId = null;
        } else {
          room.status = 'gameLobby';
        }
        broadcastRoomState(room, {
          eventKind: 'match_quit',
          toast: typeof msg.toast === 'string' ? msg.toast : 'ホストがゲームを終了しました。',
        });
        return;
      }

      if (type === 'game_action') {
        const match = room.match;
        if (!match || room.status !== 'playing') {
          sendJson(ws, { type: 'error', code: 'NO_ACTIVE_MATCH', message: '現在進行中の対局がありません。' });
          return;
        }
        if (msg.matchId && msg.matchId !== match.matchId) {
          sendJson(ws, { type: 'error', code: 'STALE_MATCH', message: '対局がすでに更新されています。' });
          return;
        }

        const isCpuAction = Boolean(msg.isCpuAction);
        const humanCount = match.config.registeredPlayers.length;
        const isCpuTurn = match.activeTurnSeat >= humanCount;

        if (isCpuAction) {
          if (!member.isHost) {
            sendJson(ws, { type: 'error', code: 'HOST_ONLY', message: 'CPU操作はホスト端末のみ同期できます。' });
            return;
          }
          if (!isCpuTurn) {
            sendJson(ws, { type: 'error', code: 'NOT_CPU_TURN', message: '現在はCPUのターンではありません。' });
            return;
          }
        } else {
          if (member.seatIndex !== match.activeTurnSeat) {
            sendJson(ws, { type: 'error', code: 'NOT_YOUR_TURN', message: 'あなたのターンではないため操作できません。' });
            return;
          }
        }

        const actionType = typeof msg.actionType === 'string' ? msg.actionType : '';
        if (!actionType) return;

        match.seq += 1;
        const record: MatchActionRecord = {
          seq: match.seq,
          seatIndex: member.seatIndex,
          actionType,
          payload: msg.payload ?? {},
          isCpuAction,
        };
        match.actions.push(record);
        if (match.actions.length > 200) {
          match.actions.shift();
        }

        if (typeof msg.nextActiveTurnSeat === 'number' && Number.isInteger(msg.nextActiveTurnSeat) && msg.nextActiveTurnSeat >= 0) {
          match.activeTurnSeat = msg.nextActiveTurnSeat;
        }

        broadcastEvent(room, 'match_action', {
          matchId: match.matchId,
          gameId: match.gameId,
          action: record,
          activeTurnSeat: match.activeTurnSeat,
        });
        return;
      }

      if (type === 'match_snapshot') {
        const match = room.match;
        if (!match || room.status !== 'playing') return;
        if (msg.matchId && msg.matchId !== match.matchId) return;

        // Host always authorized; active seat also authorized as fallback
        if (!member.isHost && member.seatIndex !== match.activeTurnSeat) return;

        const nextSeat =
          typeof msg.activeTurnSeat === 'number' && Number.isInteger(msg.activeTurnSeat) && msg.activeTurnSeat >= 0
            ? msg.activeTurnSeat
            : match.activeTurnSeat;
        const snapSeq = typeof msg.seq === 'number' && msg.seq >= (match.snapshot?.seq ?? 0) ? msg.seq : match.seq;

        match.activeTurnSeat = nextSeat;
        if (msg.snapshot !== undefined) {
          match.snapshot = {
            seq: snapSeq,
            activeTurnSeat: nextSeat,
            data: msg.snapshot,
          };
          match.actions = match.actions.filter((a) => a.seq > snapSeq);
        }

        broadcastEvent(room, 'turn_synced', {
          matchId: match.matchId,
          seq: match.seq,
          activeTurnSeat: match.activeTurnSeat,
        });
        return;
      }

      if (type === 'finish_match') {
        const match = room.match;
        if (!match || (room.status !== 'playing' && room.status !== 'result')) return;
        if (msg.matchId && msg.matchId !== match.matchId) return;
        if (!member.isHost && member.seatIndex !== match.activeTurnSeat) return;

        // Avoid duplicate end transitions
        if (room.status === 'result') return;

        room.status = 'result';
        room.endScores = {
          gameId: match.gameId,
          scores: Array.isArray(msg.scores) ? (msg.scores as EndScoresPayload['scores']) : [],
          lowestScoreWins: typeof msg.lowestScoreWins === 'boolean' ? msg.lowestScoreWins : undefined,
          winnerMessage: typeof msg.winnerMessage === 'string' ? msg.winnerMessage : undefined,
        };

        broadcastRoomState(room, {
          eventKind: 'match_finished',
        });
      }
    });
  });
}
