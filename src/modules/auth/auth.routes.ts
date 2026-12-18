import { Router } from "express";
import { accountLimiter, loginLimiter } from "../../middleware/rateLimit";
import { requireAuth } from "../../middleware/auth";
import * as controller from "./auth.controller";

export const authRouter = Router();
authRouter.post("/register", accountLimiter, controller.register);
authRouter.post("/login", loginLimiter, controller.login);
authRouter.post("/refresh", controller.refresh);
authRouter.post("/logout", controller.logout);
authRouter.post("/forgot-password", accountLimiter, controller.forgotPassword);
authRouter.post("/reset-password", accountLimiter, controller.resetPassword);
authRouter.use(requireAuth);
authRouter.get("/me", controller.me);
authRouter.patch("/me", controller.updateMe);
authRouter.post("/logout-all", controller.logoutAll);
authRouter.post("/change-password", controller.changePassword);
authRouter.delete("/account", controller.deleteAccount);
