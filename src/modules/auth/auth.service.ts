import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import { env } from "../../config/env";
import { sha256, randomToken } from "../../lib/crypto";
import { AppError, badRequest, notFound, unauthorized } from "../../lib/errors";
import { sendMail } from "../../lib/mailer";
import { logger } from "../../lib/logger";
import { eraseChildMedia } from "../../lib/cloudinary";
import { prisma, Prisma } from "../../lib/prisma";
import { signAccessToken, type AuthUser } from "../../middleware/auth";
import { assertLanguageEnabled } from "../languages/languages.service";
import type { User } from "../../generated/prisma/client";

type Db = Prisma.TransactionClient | typeof prisma;

const minutesFromNow = (minutes: number) =>
  new Date(Date.now() + minutes * 60_000);
const hash = (password: string) => bcrypt.hash(password, env.BCRYPT_ROUNDS);

const toPublicUser = (user: User) => ({
  id: user.id,
  email: user.email,
  language: user.language,
  role: user.role,
  createdAt: user.createdAt,
});

const invalidCredentials = () =>
  new AppError(401, 'INVALID_CREDENTIALS', 'That email or password is not right.');

// Compared against when the email is unknown so response time does not reveal whether an account exists.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hash(randomToken()));

async function issueSession(
  user: AuthUser,
  familyId: string = randomUUID(),
  db: Db = prisma,
) {
  const refreshToken = randomToken();
  await db.refreshToken.create({
    data: {
      userId: user.id,
      familyId,
      tokenHash: sha256(refreshToken),
      expiresAt: minutesFromNow(env.REFRESH_TOKEN_TTL_DAYS * 24 * 60),
    },
  });
  return {
    accessToken: signAccessToken(user),
    refreshToken,
    expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
  };
}

const revokeAllSessions = (userId: string, db: Db = prisma) =>
  db.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });

async function verifyPassword(userId: string, password: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw unauthorized();
  if (!(await bcrypt.compare(password, user.passwordHash)))
    throw new AppError(403, "WRONG_PASSWORD", "That password is not right.");
  return user;
}

export async function register(input: {
  email: string; 
  password: string;
  language: string;
}) {
  await assertLanguageEnabled(input.language);
  const passwordHash = await hash(input.password);

  try {
    const user = await prisma.user.create({
      data: { email: input.email, passwordHash, language: input.language },
    });
    void sendMail(
      user.email,
      'Welcome to Routine Cards',
      'Welcome to Routine Cards. Your account is ready. You can now sign in and create your first child profile and routines.',
    ).catch(() => logger.error({ userId: user.id }, 'Welcome email failed'));
    return { user: toPublicUser(user), tokens: await issueSession(user) };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new AppError(
        409,
        "EMAIL_TAKEN",
        "An account with this email already exists.",
      );
    }
    throw error;
  }
}

async function recordFailedLogin(userId: string) {
  const { failedLoginAttempts } = await prisma.user.update({
    where: { id: userId },
    data: { failedLoginAttempts: { increment: 1 } },
    select: { failedLoginAttempts: true },
  });
  if (failedLoginAttempts >= env.MAX_FAILED_LOGINS) {
    await prisma.user.update({
      where: { id: userId },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: minutesFromNow(env.LOCKOUT_MINUTES),
      },
    });
  }
}

export async function login(input: { email: string; password: string }) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) {
    await bcrypt.compare(input.password, await getDummyHash());
    throw invalidCredentials();
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw invalidCredentials();
  }
  if (!(await bcrypt.compare(input.password, user.passwordHash))) {
    await recordFailedLogin(user.id);
    throw invalidCredentials();
  }
  if (user.failedLoginAttempts > 0 || user.lockedUntil) {
    await prisma.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });
  }
  const session = await issueSession(user);
  await sendMail(
    user.email,
    'New sign-in to your Routine Cards account',
    `A successful sign-in to your account was recorded at ${new Date().toISOString()}. If this was not you, reset your password and sign out of other sessions.`,
  ).catch(() => logger.error({ userId: user.id }, 'Sign-in notification email failed'));
  return { user: toPublicUser(user), tokens: session };
}

/** Rotates the refresh token. Presenting an already used token revokes the whole session family. */
export async function refreshSession(token: string) {
  const record = await prisma.refreshToken.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: true },
  });
  if (!record) throw unauthorized();

  if (record.revokedAt) {
    await prisma.refreshToken.updateMany({
      where: { familyId: record.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw unauthorized();
  }
  if (record.expiresAt < new Date()) throw unauthorized();

  return prisma.$transaction(async (tx) => {
    const claimed = await tx.refreshToken.updateMany({
      where: { id: record.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (claimed.count === 0) throw unauthorized();
    return issueSession(record.user, record.familyId, tx);
  });
}

export async function logout(token: string) {
  const record = await prisma.refreshToken.findUnique({
    where: { tokenHash: sha256(token) },
    select: { familyId: true },
  });
  if (record) {
    await prisma.refreshToken.updateMany({
      where: { familyId: record.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}

export const logoutEverywhere = async (userId: string) => {
  await revokeAllSessions(userId);
};

export async function requestPasswordReset(email: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true },
  });
  if (!user) return;

  const token = randomToken(32);
  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
    prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: sha256(token),
        expiresAt: minutesFromNow(env.PASSWORD_RESET_TTL_MINUTES),
      },
    }),
  ]);

  const resetUrl = new URL(env.PASSWORD_RESET_URL);
  resetUrl.searchParams.set('token', token);

  await sendMail(
    user.email,
    'Reset your Routine Cards password',
    `Use this link to choose a new password:\n\n${resetUrl.toString()}\n\nThis link expires in ${env.PASSWORD_RESET_TTL_MINUTES} minutes and can only be used once. If you did not request a password reset, you can ignore this email.`,
  );
}

export async function resetPassword(token: string, password: string) {
  const invalid = () =>
    badRequest(
      "That password reset link is invalid or expired. Request a new one and try again.",
      "RESET_TOKEN_INVALID",
    );
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: sha256(token) },
  });
  if (!record || record.usedAt || record.expiresAt < new Date())
    throw invalid();

  const passwordHash = await hash(password);
  await prisma.$transaction(async (tx) => {
    const claimed = await tx.passwordResetToken.updateMany({
      where: { id: record.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (claimed.count === 0) throw invalid();
    await tx.user.update({
      where: { id: record.userId },
      data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null },
    });
    await revokeAllSessions(record.userId, tx);
  });
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
) {
  const user = await verifyPassword(userId, currentPassword);
  const passwordHash = await hash(newPassword);

  return prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { passwordHash } });
    await revokeAllSessions(userId, tx);
    return issueSession(user, randomUUID(), tx);
  });
}

export async function getMe(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw notFound("Your account");
  return toPublicUser(user);
}

export async function updateLanguage(userId: string, language: string) {
  await assertLanguageEnabled(language);
  return toPublicUser(
    await prisma.user.update({ where: { id: userId }, data: { language } }),
  );
}

/** Removes the account and, through cascading foreign keys, every child profile and record beneath it. */
export async function deleteAccount(userId: string, password: string) {
  await verifyPassword(userId, password);
  const children = await prisma.child.findMany({ where: { parentId: userId }, select: { id: true } });
  for (const child of children) await eraseChildMedia(child.id);
  await prisma.user.delete({ where: { id: userId } });
}
