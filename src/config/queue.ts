// src/queues/reservation.queue.ts
import { Queue } from "bullmq";
import { redis } from "../config/redis.js";

export const reservationQueue = new Queue("reservation-expiry", {
  connection: redis
});

export const orderQueue = new Queue("order-creation", {
  connection: redis
});