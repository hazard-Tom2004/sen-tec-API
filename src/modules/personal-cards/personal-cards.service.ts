import { AppError, badRequest, notFound } from '../../lib/errors';
import { assertCloudinaryAsset, deleteMedia, signedPersonalUpload } from '../../lib/cloudinary';
import { prisma } from '../../lib/prisma';
import { requireOwnedChild } from '../children/children.service';

const privateId = (childId: string, cardKey: string, kind: 'image' | 'audio') =>
  `sen/family/${childId}/${cardKey}-${kind}`;

async function ownedPersonalCard(parentId: string, childId: string, cardKey: string) {
  await requireOwnedChild(parentId, childId);
  const card = await prisma.wordCard.findFirst({ where: { key: cardKey, personalisable: true, isActive: true } });
  if (!card) throw notFound('That personalisable card');
  return card;
}

export async function createUploadSignatures(parentId: string, childId: string, cardKey: string) {
  await ownedPersonalCard(parentId, childId, cardKey);
  return {
    image: signedPersonalUpload(childId, cardKey, 'image'),
    audio: signedPersonalUpload(childId, cardKey, 'audio'),
  };
}

export async function updatePersonalCard(
  parentId: string,
  childId: string,
  cardKey: string,
  input: { imagePublicId?: string; audioPublicId?: string },
) {
  const card = await ownedPersonalCard(parentId, childId, cardKey);
  if (!input.imagePublicId && !input.audioPublicId) throw badRequest('Provide an image or audio public ID.');

  const expectedImage = privateId(childId, cardKey, 'image');
  const expectedAudio = privateId(childId, cardKey, 'audio');
  if (input.imagePublicId && input.imagePublicId !== expectedImage) throw badRequest('The image must be uploaded to your child’s private media folder.', 'MEDIA_FOLDER_INVALID');
  if (input.audioPublicId && input.audioPublicId !== expectedAudio) throw badRequest('The audio must be uploaded to your child’s private media folder.', 'MEDIA_FOLDER_INVALID');

  const [image, audio] = await Promise.all([
    input.imagePublicId ? assertCloudinaryAsset(input.imagePublicId, 'image') : null,
    input.audioPublicId ? assertCloudinaryAsset(input.audioPublicId, 'audio') : null,
  ]);
  const existing = await prisma.childCardOverride.findFirst({ where: { childId, cardId: card.id, child: { parentId } } });
  const override = await prisma.childCardOverride.upsert({
    where: { childId_cardId: { childId, cardId: card.id } },
    create: {
      childId,
      cardId: card.id,
      imagePublicId: input.imagePublicId ?? null,
      imageVersion: image?.version ?? null,
      audioPublicId: input.audioPublicId ?? null,
      audioVersion: audio?.version ?? null,
    },
    update: {
      ...(input.imagePublicId ? { imagePublicId: input.imagePublicId, imageVersion: image?.version ?? null } : {}),
      ...(input.audioPublicId ? { audioPublicId: input.audioPublicId, audioVersion: audio?.version ?? null } : {}),
    },
  });

  const replaced = [
    ...(input.imagePublicId && existing?.imagePublicId && existing.imagePublicId !== input.imagePublicId ? [{ publicId: existing.imagePublicId, kind: 'image' as const, authenticated: true }] : []),
    ...(input.audioPublicId && existing?.audioPublicId && existing.audioPublicId !== input.audioPublicId ? [{ publicId: existing.audioPublicId, kind: 'audio' as const, authenticated: true }] : []),
  ];
  try {
    await deleteMedia(replaced);
  } catch (error) {
    throw new AppError(503, 'OLD_MEDIA_DELETE_FAILED', 'The replacement was saved but an older private file could not be removed. Retry the update.');
  }
  return override;
}

export async function deletePersonalCard(parentId: string, childId: string, cardKey: string) {
  const card = await ownedPersonalCard(parentId, childId, cardKey);
  const override = await prisma.childCardOverride.findFirst({ where: { childId, cardId: card.id, child: { parentId } } });
  if (!override) return;
  const assets = [
    ...(override.imagePublicId ? [{ publicId: override.imagePublicId, kind: 'image' as const, authenticated: true }] : []),
    ...(override.audioPublicId ? [{ publicId: override.audioPublicId, kind: 'audio' as const, authenticated: true }] : []),
  ];
  await deleteMedia(assets);
  await prisma.childCardOverride.deleteMany({ where: { childId, cardId: card.id, child: { parentId } } });
}
