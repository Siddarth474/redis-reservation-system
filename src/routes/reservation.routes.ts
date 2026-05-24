import { Router } from "express";
import * as reservationController from "../controllers/reservation.controller.js";

const router = Router();

router
  .post("/item", reservationController.createItem)
  .post("/reserve/:userId/:itemId", reservationController.reserveItem)
  .post("/confirm", reservationController.confirmOrder)
//   .post("cancel")
//    .get("/stock/:itemId", getItemStock);

export default router;


