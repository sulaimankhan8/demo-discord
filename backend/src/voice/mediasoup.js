import mediasoup from "mediasoup";
import { ENV } from "../utils/env.js";

/*
workers = [
  { worker, webRtcServer, pid }
]
*/
const workers = [];
let nextWorkerIndex = 0;

/* ---------------- CREATE WORKER ---------------- */

/**
 * Each worker carries all its calls over one port (UDP and TCP): RTC_PORT + index.
 * Firewalls and Docker then need one open port per worker instead of a thousand.
 */
async function createWorker(index) {
  const worker = await mediasoup.createWorker();
  const listen = { ip: "0.0.0.0", announcedAddress: ENV.PUBLIC_IP, port: ENV.RTC_PORT + index };
  const webRtcServer = await worker.createWebRtcServer({
    listenInfos: [
      { protocol: "udp", ...listen },
      { protocol: "tcp", ...listen },
    ],
  });

  console.log(`🔥 Mediasoup worker created (PID ${worker.pid}, port ${listen.port})`);

  worker.on("died", async () => {
    console.error(`💥 Worker ${worker.pid} died. Restarting...`);

    const idx = workers.findIndex((w) => w.pid === worker.pid);
    if (idx !== -1) workers.splice(idx, 1);

    try {
      workers.push(await createWorker(index));
      console.log("✅ Replacement worker started");
    } catch (err) {
      console.error("❌ Failed to restart worker", err);
    }
  });

  return { worker, webRtcServer, pid: worker.pid };
}

/* ---------------- INIT WORKERS ---------------- */

export async function initMediasoup() {
  for (let i = 0; i < ENV.MEDIASOUP_WORKERS; i++) {
    workers.push(await createWorker(i));
  }

  console.log(`🔥 Created ${workers.length} mediasoup workers`);
}

/* ---------------- GET NEXT WORKER ---------------- */

export function getNextWorker() {
  if (workers.length === 0) {
    throw new Error("No mediasoup workers available");
  }

  nextWorkerIndex %= workers.length;
  return workers[nextWorkerIndex++];
}
