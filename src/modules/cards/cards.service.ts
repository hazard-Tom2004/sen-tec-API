import { imageUrl, audioUrl, signUrl, privateImageUrl, privateAudioUrl } from '../../lib/cloudinary';
import { prisma } from '../../lib/prisma';
import type { CardTranslation, WordCard } from '../../generated/prisma/client';

type CatalogCard = WordCard & {
  translations: CardTranslation[];
  group: { key: string; sortOrder: number; translations: { language: string; name: string }[] };
  overrides: { imagePublicId: string | null; imageVersion: number | null; audioPublicId: string | null; audioVersion: number | null }[];
};

export function presentCatalogCard(card: CatalogCard, language: string) {
  const requested = card.translations.find(({ language: code }) => code === language);
  const english = card.translations.find(({ language: code }) => code === 'en');
  const chosen = requested ?? english;
  const override = card.overrides[0];
  const group = card.group.translations.find(({ language: code }) => code === language)
    ?? card.group.translations.find(({ language: code }) => code === 'en');

  return {
    id: card.id,
    key: card.key,
    groupKey: card.group.key,
    groupName: group?.name ?? card.group.key,
    groupSortOrder: card.group.sortOrder,
    kind: card.kind,
    sortOrder: card.sortOrder,
    image: { url: override?.imagePublicId ? privateImageUrl(override.imagePublicId, override.imageVersion) : imageUrl(card.imagePublicId!, card.imageVersion) },
    text: chosen?.text ?? english?.text ?? card.key,
    languageUsed: requested ? language : 'en',
    audio: override?.audioPublicId
      ? { url: privateAudioUrl(override.audioPublicId, override.audioVersion) }
      : requested?.audioPublicId
        ? { url: audioUrl(requested.audioPublicId, requested.audioVersion) }
        : null,
    english: {
      text: english?.text ?? card.key,
      audio: english?.audioPublicId ? { url: audioUrl(english.audioPublicId, english.audioVersion) } : null,
    },
    verified: chosen?.verified ?? false,
    personalisable: card.personalisable,
    isPersonalised: Boolean(override?.imagePublicId || override?.audioPublicId),
    embeddedContentKey: card.embeddedContentKey,
    sign: card.signStatus === 'APPROVED' && card.signPublicId ? { url: signUrl(card.signPublicId, card.signVersion) } : null,
  };
}

export async function loadCatalogCards(parentId: string, childId: string, language: string) {
  const cards = await prisma.wordCard.findMany({
    where: {
      isActive: true,
      imagePublicId: { not: null },
    },
    include: {
      translations: { where: { language: { in: [...new Set([language, 'en'])] } } },
      group: { include: { translations: { where: { language: { in: [...new Set([language, 'en'])] } } } } },
      overrides: { where: { childId, child: { parentId } } },
    },
    orderBy: [{ sortOrder: 'asc' }, { key: 'asc' }],
  });
  return cards.map((card) => presentCatalogCard(card, language));
}

