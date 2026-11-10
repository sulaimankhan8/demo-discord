import { Queue } from "bullmq";
import { bullConnection } from "../redis/bullConnection.js";

export const notificationQueue = new Queue(
    "notifications",
    {connection: bullConnection,
         defaultJobOptions: {
        removeOnComplete: 100,
        removeOnFail: 500,
        attempts: 3,
        backoff: {
          type: "exponential",
          delay: 1000,
        },
    },
    }

);