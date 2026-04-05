import express from "express";
import morgan from "morgan";
import authRoutes from "./routes/auth.routes.js";
import cookieParser from "cookie-parser";
const app = express()


app.use(express.json())
app.use(morgan("dev"))
app.use(cookieParser())

app.get("/", (req, res) => {
    res.send("Application is running")
})
app.use("/api/auth", authRoutes)

export default app;