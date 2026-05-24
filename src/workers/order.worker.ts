import { Worker } from "bullmq";
import { redis } from "../config/redis.js";
import { prisma } from "../lib/prisma.js";
import { OrderStatus } from "../../generated/prisma/enums.js";

const orderWorker = new Worker(
  "order-creation",
  async (job) => {
    const { itemId, userId } = job.data;

    const [order, item] = await prisma.$transaction([
      prisma.order.create({
        data: {
          userId,
          itemId,
          quantity: 1,
          status: OrderStatus.CONFIRMED,
        },
      }),
      prisma.item.update({
        where: {
          id: itemId,
          stock: { gt: 0 },
        },
        data: {
          stock: {
            decrement: 1,
          },
        },
      }),
    ]);

    console.log("Order created", order);
  },
  {
    connection: redis,
    concurrency: 10,
  },
);

orderWorker.on("completed", (job) => {
  console.log(`Order Job ${job.id} completed\n`);
});

orderWorker.on("failed", (job, err) => {
  if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
    console.log(`Order Job ${job.id} permanently failed\n`);
  } else {
    console.log(`Retrying order job ${job?.id}: ${err.message}\n`);
  }
});
