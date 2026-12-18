import type { RequestHandler } from "express";
import { currentUser } from "../../middleware/auth";
import * as schemas from "./auth.schemas";
import * as auth from "./auth.service";

export const register: RequestHandler = async (req, res) =>
  res
    .status(201)
    .json(await auth.register(schemas.registerSchema.parse(req.body)));
export const login: RequestHandler = async (req, res) =>
  res.json(await auth.login(schemas.loginSchema.parse(req.body)));
export const refresh: RequestHandler = async (req, res) => {
  const { refreshToken } = schemas.refreshSchema.parse(req.body);
  res.json({ tokens: await auth.refreshSession(refreshToken) });
};
export const logout: RequestHandler = async (req, res) => {
  await auth.logout(schemas.refreshSchema.parse(req.body).refreshToken);
  res.status(204).end();
};
export const forgotPassword: RequestHandler = (req, res) => {
  const { email } = schemas.forgotPasswordSchema.parse(req.body);
  void auth
    .requestPasswordReset(email)
    .catch(() => req.log.error("Password reset request failed"));
  res
    .status(202)
    .json({
      message: "If that email has an account, a reset link is on its way.",
    });
};
export const resetPassword: RequestHandler = async (req, res) => {
  const { token, password } = schemas.resetPasswordSchema.parse(req.body);
  await auth.resetPassword(token, password);
  res.status(204).end();
};
export const me: RequestHandler = async (req, res) =>
  res.json({ user: await auth.getMe(currentUser(req).id) });
export const updateMe: RequestHandler = async (req, res) => {
  const { language } = schemas.updateMeSchema.parse(req.body);
  res.json({ user: await auth.updateLanguage(currentUser(req).id, language) });
};
export const logoutAll: RequestHandler = async (req, res) => {
  await auth.logoutEverywhere(currentUser(req).id);
  res.status(204).end();
};
export const changePassword: RequestHandler = async (req, res) => {
  const { currentPassword, newPassword } = schemas.changePasswordSchema.parse(
    req.body,
  );
  res.json({
    tokens: await auth.changePassword(
      currentUser(req).id,
      currentPassword,
      newPassword,
    ),
  });
};
export const deleteAccount: RequestHandler = async (req, res) => {
  await auth.deleteAccount(
    currentUser(req).id,
    schemas.deleteAccountSchema.parse(req.body).password,
  );
  res.status(204).end();
};
