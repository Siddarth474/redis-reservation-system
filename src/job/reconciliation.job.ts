import { OrderStatus } from "../../generated/prisma/enums";
import { redis } from "../config/redis";
import { prisma } from "../lib/prisma"

// const reconciliationStock = async () => {
//     const items = await prisma.item.findMany();

//     for(const item of items) {
//         const redisStockKey = `stock:${item.id}`;
//         const reservations = await redis.keys("reservation:*"); // O(N) Not Scalable 

//         let reservedCount = 0;
//         for(const key of reservations) {
//             const data = await redis.get(key);
//             if(!data) continue;

//             const res = JSON.parse(data);

//             if(res.itemId === item.id && res.status === OrderStatus.RESERVED) {
//                 reservedCount++;
//             }
//         }
//         const expectedStock = item.stock - reservedCount;

//         await redis.set(redisStockKey, expectedStock.toString());
//     }
// }

// export const reconcileOrders = async () => {
//   const reservations = await redis.keys("reservation:*");

//   for (const key of reservations) {
//     const data = await redis.get(key);
//     if (!data) continue;

//     const res = JSON.parse(data);

//     if (res.status === OrderStatus.CONFIRMED) {
//       const exists = await prisma.order.findFirst({
//         where: {
//           userId: res.userId,
//           itemId: res.itemId,
//         },
//       });

//       if (!exists) {
//         await prisma.order.create({
//           data: {
//             userId: res.userId,
//             itemId: res.itemId,
//             quantity: 1,
//             status: OrderStatus.CONFIRMED,
//           },
//         });

//         console.log("Recovered missing order");
//       }
//     }
//   }
// };

export const reconciliationStock = async () => {
    const items = await prisma.item.findMany();
    
    for(const item of items) {
        const redisStockKey = `stock:${item.id}`;
        const reservedCountKey = `reserved_count:${item.id}`;

        const reservedCount = parseInt((await redis.get(reservedCountKey)) || "0");

        const expectedStock = item.stock - reservedCount;
        await redis.set(redisStockKey, expectedStock.toString());

        console.log(`Synced stock for ${item.id}`);
    }
}

export const reconcileOrders = async () => {
    const activeReservations = await redis.smembers("reservation:active");

    for(const reservationId of activeReservations) {
        const data = await redis.get(`reservation:${reservationId}`);
        if(!data) continue;

        const res = JSON.parse(data);

        if(res.status === OrderStatus.CONFIRMED) {
            const exist = await prisma.order.findFirst({
                where: {
                    userId: res.userId,
                    itemId: res.itemId
                }
            });

            if(!exist) {
                await prisma.order.create({
                    data: {
                        userId: res.userId,
                        itemId: res.itemId,
                        quantity: 1,
                        status: OrderStatus.CONFIRMED,
                    },
                });

                console.log("Recovered missing order");
            }
        }
    }
}

export const runReconciliation = async () => {
    await reconciliationStock();
    await reconcileOrders();
}