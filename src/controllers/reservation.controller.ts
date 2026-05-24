import { NextFunction, Request, Response } from "express";
import * as reservationService from "../services/reservation.service.js";

export const createItem = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { name, stock } = req.body;
        const item = await reservationService.createItem(name, stock);
        return res.status(201).json({
            data: item,
            message: "Item created"
        });
    } catch (error: any) {
        next(error);
    }
}

export const reserveItem = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { userId, itemId } = req.params;

        const reservation = await reservationService.reserveItem(userId as string, itemId as string);

        return res.status(201).json({
            data: reservation,
            message: "Item reserved"
        });
    } catch (error: any) {
        next(error);
    }
}

export const confirmOrder = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { reservationId, itemId, userId } = req.body;

        const { orderId } = await reservationService.confirmOrder(
            itemId as string, 
            userId as string, 
            reservationId as string
        );

        return res.status(200).json({
            data: {
                orderId
            },
            message: "Order confirmed"
        });
        
    } catch (error: any) {
        next(error);
    }
}
