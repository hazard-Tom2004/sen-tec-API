import { notFound } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { pickTranslation, visibleTranslations } from "../../lib/translations";
import { assertLanguageEnabled } from "../languages/languages.service";

export async function listTips(language: string) {
  const tips = await prisma.parentTip.findMany({
    include: { translations: { where: visibleTranslations() } },
    orderBy: { createdAt: "asc" },
  });

  return tips.flatMap((tip) => {
    const { translation, isFallback } = pickTranslation(
      tip.translations,
      language,
    );
    return translation
      ? [
          {
            id: tip.id,
            key: tip.key,
            title: translation.title,
            body: translation.body,
            language: translation.language,
            isFallback,
          },
        ]
      : [];
  });
}

export const adminListTips = () =>
  prisma.parentTip.findMany({
    include: { translations: { orderBy: { language: "asc" } } },
    orderBy: { createdAt: "asc" },
  });

export const createTip = (key: string) =>
  prisma.parentTip.create({ data: { key } });

export async function deleteTip(id: string) {
  const removed = await prisma.parentTip.deleteMany({ where: { id } });
  if (removed.count === 0) throw notFound("That tip");
}

interface TipTranslationInput {
  title: string;
  body: string;
  verified: boolean;
  reviewer?: string | undefined;
}

export const saveTipTranslation = async (
  tipId: string,
  language: string,
  input: TipTranslationInput,
) => {
  await assertLanguageEnabled(language);
  const data = {
    title: input.title,
    body: input.body,
    verified: input.verified,
    reviewer: input.reviewer ?? null,
  };
  return prisma.tipTranslation.upsert({
    where: { tipId_language: { tipId, language } },
    create: { tipId, language, ...data },
    update: data,
  });
};
