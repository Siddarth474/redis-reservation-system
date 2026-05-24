import { Worker } from "bullmq";
import { redis } from "../config/redis.js";
import { CLEANUP_LUA } from "../script/luaScripts.js";

const reservationWorker = new Worker(
  "reservation-expiry",
  async (job) => {
    const { reservationId, itemId, userId } = job.data;

    //const reservation = JSON.parse(data);
    const stockKey = `stock:${itemId}`;
    const userKey = `user_reservation:${userId}:${itemId}`;
    const reservationKey = `reservation:${reservationId}`;

    try {
      const result = await redis.eval(
        CLEANUP_LUA,
        3,
        reservationKey,
        stockKey,
        userKey,
      );

      if (result === 1) {
        console.log(`Stock restored: ${reservationId}`);
      } else {
        console.log(`Skipped: ${reservationId}`);
      }
    } catch (error: any) {
      console.error("Worker error:", error.message);
      throw error;
    }
  },
  {
    connection: redis,
    concurrency: 10,
  },
);

reservationWorker.on("completed", (job) => {
  console.log(`Job ${job.id} completed\n`);
});

reservationWorker.on("failed", (job, err) => {
  if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
    console.log(`Job ${job.id} permanently failed\n`);
  } else {
    console.log(`Retrying job ${job?.id}: ${err.message}\n`);
  }
});
