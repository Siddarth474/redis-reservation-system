import express from "express";
import reservationRouter from "./routes/reservation.routes.js";
import { errorMiddleware } from "./middleware/error.middleare.js";

const app = express();

app.use(express.json());

app.use("/api", reservationRouter);

app.use(errorMiddleware);

app.listen(3000, () => {
    console.log("Server is running on port 3000");
});
