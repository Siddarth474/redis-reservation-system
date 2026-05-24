import { redis } from "../config/redis.js";
import { prisma } from "../lib/prisma.js";
import { ApiError } from "../utils/ApiError.js";
import { v4 as uuid } from "uuid";
import { CONFIRM_LUA, RESERVE_LUA } from "../script/luaScripts.js";
import { orderQueue, reservationQueue } from "../config/queue.js";

export const createItem = async (name: string, stock: number) => {
  if (!name || typeof stock !== "number" || stock < 0) {
    throw new ApiError(400, "Invalid name or stock");
  }

  const item = await prisma.item.create({
    data: { name, stock },
  });

  try {
    await redis.set(`stock:${item.id}`, stock.toString());
  } catch (err) {
    await prisma.item.delete({ where: { id: item.id } });
    console.error("Redis sync failed", err);
    throw new ApiError(500, "Redis sync failed");
  }

  return item;
};

export const reserveItem = async (userId: string, itemId: string) => {
  if (!userId || !itemId) {
    throw new ApiError(400, "User ID and Item ID are required");
  }

  const reservationId = uuid();
  const redisTtl = 210; // 3 mins (buffer slightly longer than queue delay to prevent race conditions)

  const stockKey = `stock:${itemId}`;
  const reservationKey = `reservation:${reservationId}`;
  const userReservationKey = `user_reservation:${userId}:${itemId}`;

  const result = await redis.eval(
    RESERVE_LUA,
    3,
    stockKey,
    reservationKey,
    userReservationKey,
    reservationId,
    userId,
    itemId,
    redisTtl,
  );

  if (result === -1) {
    throw new ApiError(400, "Out of Stock");
  }

  if (result === -2) {
    throw new ApiError(400, "Already had reservation");
  }

  await reservationQueue.add(
    "expire-reservation",
    {
      reservationId,
      itemId,
      userId,
    },
    {
      jobId: reservationId,
      delay: 180 * 1000, // 2 mins
      attempts: 3,
      backoff: {
        type: "exponential",
        delay: 1000,
      },
      removeOnComplete: true,
      removeOnFail: false,
    },
  );

  return {
    reservationId,
    expiresIn: 120, // 2 mins user-facing expiry
  };
};

export const confirmOrder = async (
  itemId: string,
  userId: string,
  reservationId: string,
) => {
  const reservationKey = `reservation:${reservationId}`;
  const userReservationKey = `user_reservation:${userId}:${itemId}`;

  const result = await redis.eval(
    CONFIRM_LUA,
    2,
    reservationKey,
    userReservationKey,
    userId,
    itemId,
  );

  if (result === -1) {
    throw new ApiError(400, "Reservation not found or expired");
  }

  if (result === -2) {
    throw new ApiError(400, "Invalid reservation");
  }

  if (result === -3) {
    throw new ApiError(400, "Already Confirmed");
  }

  const orderId = uuid();

  await orderQueue.add(
    "create-order",
    {
      itemId,
      userId,
    },
    {
      jobId: orderId,
      attempts: 3,
      backoff: {
        type: "exponential",
        delay: 1000,
      },
      removeOnComplete: true,
      removeOnFail: false,
    },
  );

  return { orderId };
};


