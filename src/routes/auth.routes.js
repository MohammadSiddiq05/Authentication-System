import { Router } from "express"
import authController from "../controllers/auth.controller.js";

const authRoutes = Router()


authRoutes.post("/register", authController.register)
authRoutes.post("/login", authController.login)
authRoutes.get("/refresh-token", authController.refreshToken)
authRoutes.get("/logout", authController.logout)
authRoutes.get("/logout-all", authController.logoutAll)

export default authRoutes;