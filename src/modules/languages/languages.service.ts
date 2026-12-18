import { badRequest, unauthorized } from "../../lib/errors";
import { prisma } from "../../lib/prisma";

export const listLanguages = () =>
  prisma.language.findMany({
    where: { enabled: true },
    orderBy: { name: "asc" },
  });

export async function accountLanguage(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { language: true } });
  if (!user) throw unauthorized();
  return user.language;
}

export async function assertLanguageEnabled(code: string) {
  const language = await prisma.language.findFirst({
    where: { code, enabled: true },
    select: { code: true },
  });
  if (!language)
    throw badRequest(
      "That language is not available yet.",
      "LANGUAGE_UNAVAILABLE",
    );
}

