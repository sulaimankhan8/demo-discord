import { Server } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter"; 
import {
  redis,
  pubClient,
  subClient,
} from "./redis/index.js";
import {
  appendMessage,
  incrementReceived,
} from "./redis/messageStream/messageStream.js";
import { ENV } from "./utils/env.js";
import {
  setOnline,
  setOffline,
  getOnlineUsers,
  refreshPresence,
} from "./redis/presence.js";

import {
  canSendMessage,
} from "./redis/ratelimiter.js";

import { isAllowedOrigin } from "./utils/origins.js";
import { guardSocket } from "./utils/guardSocket.js";
import Snowflake from "./snowflake.js";
import { eventBus } from "./events/eventBus.js";
import { EVENTS } from "./events/events.js";
import { initVoiceNamespace } from "./voice/voice.socket.js";
import { subscriber } from "./redis/pubsub/subscriber.js";
import { CHANNELS } from "./redis/pubsub/channels.js";
import { toggleMessageReaction } from "./redis/reactions/reactionService.js";

/* ---------------- CONFIG ---------------- */
const MAX_OUTBOUND_BATCH = 1000;
const OUTBOUND_FLUSH_INTERVAL = 5;
const REACTION_FLUSH_INTERVAL = 250;
const MAX_CONTENT_LENGTH = 2000;
const MAX_USERNAME_LENGTH = 32;
const MAX_CLIENTS = 2000;
const ALLOWED_EMOJIS = new Set(["like", "heart", "fire", "star"]);

// Postgres text can't hold a null character; one stored message with it would block all saving.
const cleanText = (value) => (typeof value === "string" ? value.replaceAll("\0", "").trim() : "");

/* ---------------- STATE ---------------- */
let io;
const outboundQueue = [];

// 250ms Reaction Coalescing Buffer: channel -> Map<snowflake, Map<emoji, { delta: number, total: number }>>
const reactionBuffer = new Map();
let isReactionFlushScheduled = false;

function scheduleReactionBroadcast() {
  if (isReactionFlushScheduled) return;
  isReactionFlushScheduled = true;

  setTimeout(() => {
    isReactionFlushScheduled = false;
    if (!io || reactionBuffer.size === 0) return;

    for (const [channelId, messagesMap] of reactionBuffer.entries()) {
      const updates = [];

      for (const [snowflake, emojisMap] of messagesMap.entries()) {
        const deltas = [];
        for (const [emoji, info] of emojisMap.entries()) {
          if (info.delta !== 0) {
            deltas.push({ emoji, delta: info.delta, total: info.total });
          }
        }
        if (deltas.length > 0) {
          updates.push({ snowflake, deltas });
        }
      }

      if (updates.length > 0) {
        io.to(channelId).emit("reaction:batch_update", { updates });
      }
    }

    reactionBuffer.clear();
  }, REACTION_FLUSH_INTERVAL);
}

// Track total messages received across all sockets
let totalMessagesReceived = 0;

if (ENV.DEBUG_METRICS) {
  setInterval(() => {
    console.log(`[${process.pid}] SERVER_RECEIVED = ${totalMessagesReceived}`);
  }, 5000).unref();
}

/* ---------------- SNOWFLAKE ---------------- */
const snowflakeGn = new Snowflake({
  datacenterId: 1,
  workerId: Number(process.env.NODE_APP_INSTANCE || 0)
});

/* ---------------- BROADCAST ---------------- */
function broadcastBatch(batch) {
  if (!batch.length) return;
  io.to("global-chat").emit("new-message-batch", batch);
}

setInterval(() => {
  if (outboundQueue.length === 0) return;
  const batch = outboundQueue.splice(0, MAX_OUTBOUND_BATCH);
  broadcastBatch(batch);
}, OUTBOUND_FLUSH_INTERVAL);

/* ---------------- ACK PUBSUB ---------------- */
async function initAckSubscriber() {
  await subscriber.subscribe(CHANNELS.MESSAGE_ACK);
  subscriber.on("message", (channel, payload) => {
    if (channel !== CHANNELS.MESSAGE_ACK) return;
    const data = JSON.parse(payload);
    io.to(data.socketId).emit("message:ack", {
      snowflake: data.snowflake,
    });
  });
}

/* ---------------- SOCKET ---------------- */
export function initSocket(server) {
  io = new Server(server, {
    // Browsers don't apply CORS to WebSockets, so the origin is checked here.
    allowRequest: (req, callback) => callback(null, isAllowedOrigin(req.headers.origin)),
    transports: ["websocket"],
    allowUpgrades: false,
    pingInterval: 20000,
    pingTimeout: 20000,
  });

  io.adapter(createAdapter(pubClient, subClient));
  initVoiceNamespace(io);
  initAckSubscriber().catch((err) =>
    console.error("[SOCKET] Ack subscriber failed to start:", err)
  );

  io.on("connection", (socket) => {
    guardSocket(socket);
    socket.join("global-chat");

    // Not awaited: events that arrive before the handlers below exist would be lost.
    getOnlineUsers()
      .then((users) => socket.emit("presence:update", { users }))
      .catch((err) => console.error("[Socket] online users:", err.message));

    socket.on("presence:online", async (payload) => {
      const userId = cleanText(payload?.userId).slice(0, 64);
      const username = cleanText(payload?.username).slice(0, MAX_USERNAME_LENGTH);
      if (!userId || !username) return;

      socket.userId = userId;
      socket.username = username;

      await setOnline({
        userId,
        username,
        socketId: socket.id,
        status: "online",
      });

      eventBus.emit(EVENTS.USER_ONLINE, { userId, username });
      socket.to("global-chat").emit("presence:update", {
        userId,
        username,
        status: "online",
      });
    });

    socket.on("presence:heartbeat", async () => {
      if (!socket.userId) return;
      await refreshPresence({
        userId: socket.userId,
        username: socket.username,
        socketId: socket.id,
      });
    });

    socket.on("disconnect", async () => {
      if (!socket.userId) return;
      const fullyOffline = await setOffline(socket.userId, socket.id);
      if (!fullyOffline) return;

      eventBus.emit(EVENTS.USER_OFFLINE, {
        userId: socket.userId,
        username: socket.username,
      });

      socket.to("global-chat").emit("presence:update", {
        userId: socket.userId,
        status: "offline",
      });
    });




    /* ---------------- SEND MESSAGE ---------------- */
    socket.on("send-message", async (payload, ack) => {
      try {
        if (io.engine.clientsCount > MAX_CLIENTS) {
          socket.emit("server-busy");
          return;
        }

        // Identity comes from the presence handshake on this socket, not from
        // the message payload, so a client can't spoof another user.
        const userId = socket.userId;
        const username = socket.username;
        const content = cleanText(payload?.content);

        if (!userId || !username) {
          ack?.({ ok: false, error: "Not identified. Send presence:online first." });
          return;
        }
        if (!content || content.length > MAX_CONTENT_LENGTH) {
          ack?.({ ok: false, error: `Message must be 1-${MAX_CONTENT_LENGTH} characters` });
          return;
        }

        const allowed = await canSendMessage(userId);
        if (!allowed) {
          socket.emit("rate-limit");
          ack?.({ ok: false, error: "Rate limited" });
          return;
        }

        incrementReceived();
        totalMessagesReceived++;

        const snowflake = snowflakeGn.generate().toString();
        const message = {
          socketId: socket.id,
          userId,
          username,
          content,
          snowflake,
          createdAt: new Date().toISOString(),
        };

        outboundQueue.push(message);
        await appendMessage(message);
        ack?.({ ok: true, snowflake });
      } catch (err) {
        console.error("[Socket] send-message error:", err);
        ack?.({ ok: false, error: "Failed to send message" });
      }
    });

    /* ---------------- TYPING ---------------- */
    socket.on("typing:start", () => {
      socket.to("global-chat").volatile.emit("typing:start", {
        userId: socket.userId,
        username: socket.username,
      });
    });

    socket.on("typing:stop", () => {
      socket.to("global-chat").volatile.emit("typing:stop", socket.userId);
    });

    /* ---------------- MESSAGE REACTIONS ---------------- */
    socket.on("message:react", async ({ snowflake, channelId = "global-chat", emoji } = {}, ack) => {
      try {
        const userId = socket.userId;
        if (!userId) {
          ack?.({ ok: false, error: "Not identified. Send presence:online first." });
          return;
        }
        if (typeof snowflake !== "string" || !/^\d{1,20}$/.test(snowflake)) {
          ack?.({ ok: false, error: "Invalid snowflake" });
          return;
        }
        if (!ALLOWED_EMOJIS.has(emoji)) {
          ack?.({ ok: false, error: "Unknown emoji" });
          return;
        }
        if (typeof channelId !== "string" || channelId.length > 64) {
          ack?.({ ok: false, error: "Invalid channel" });
          return;
        }

        // 1. In-memory atomic toggle in Redis (<0.2ms)
        const result = await toggleMessageReaction(snowflake, userId, emoji);

        // 2. Immediate ACK back to the clicking user
        ack?.({
          ok: true,
          snowflake,
          emoji,
          action: result.action,
          count: result.count,
          hasReacted: result.hasReacted,
        });

        // 3. Buffer delta for 250ms coalesced channel-wide broadcast
        if (!reactionBuffer.has(channelId)) {
          reactionBuffer.set(channelId, new Map());
        }
        const msgMap = reactionBuffer.get(channelId);
        if (!msgMap.has(snowflake)) {
          msgMap.set(snowflake, new Map());
        }
        const emojiMap = msgMap.get(snowflake);
        const prevInfo = emojiMap.get(emoji) || { delta: 0, total: result.count };
        const deltaChange = result.action === "ADDED" ? 1 : -1;

        emojiMap.set(emoji, {
          delta: prevInfo.delta + deltaChange,
          total: result.count,
        });

        // 4. Schedule 250ms broadcast flush
        scheduleReactionBroadcast();
      } catch (err) {
        console.error("[Socket] message:react error:", err);
        ack?.({ ok: false, error: err.message });
      }
    });
  });
}