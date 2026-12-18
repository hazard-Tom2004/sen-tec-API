import { cloudinaryClient } from '../lib/cloudinary';
import { prisma } from '../lib/prisma';

const languages = ['en', 'pl', 'ro', 'pa', 'ur', 'ar'];
type Resource = { public_id: string; version: number };

async function listResources(resourceType: 'image' | 'video', prefix: string): Promise<Resource[]> {
  const resources: Resource[] = [];
  let nextCursor: string | undefined;
  do {
    const page = await cloudinaryClient.api.resources({ type: 'upload', resource_type: resourceType, prefix, max_results: 500, ...(nextCursor ? { next_cursor: nextCursor } : {}) });
    resources.push(...page.resources.map((resource: Resource) => ({ public_id: resource.public_id, version: resource.version })));
    nextCursor = page.next_cursor;
  } while (nextCursor);
  return resources;
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const [cards, translations, activities, imageResources, audioResources, signResources, routineResources] = await Promise.all([
    prisma.wordCard.findMany({ select: { id: true, key: true, imagePublicId: true, imageVersion: true, signPublicId: true, signVersion: true } }),
    prisma.cardTranslation.findMany({ select: { cardId: true, language: true, audioPublicId: true, audioVersion: true, card: { select: { key: true } } } }),
    prisma.routineActivity.findMany({ select: { id: true, key: true, imagePublicId: true, imageVersion: true } }),
    listResources('image', 'sen/cards/'),
    listResources('video', 'sen/audio/'),
    listResources('video', 'sen/signs/'),
    listResources('image', 'sen/routines/'),
  ]);

  const images = new Map(imageResources.map((resource) => [resource.public_id, resource]));
  const audio = new Map(audioResources.map((resource) => [resource.public_id, resource]));
  const signs = new Map(signResources.map((resource) => [resource.public_id, resource]));
  const routineImages = new Map(routineResources.map((resource) => [resource.public_id, resource]));
  const expected = new Set<string>();
  const missingImages: string[] = [];
  const missingRoutines: string[] = [];
  const missingAudio = new Map(languages.map((language) => [language, [] as string[]]));
  let linksUpdated = 0;

  for (const card of cards) {
    const imageId = `sen/cards/${card.key}`;
    expected.add(imageId);
    const image = images.get(imageId);
    if (!image) missingImages.push(card.key);
    if (!dryRun && card.imagePublicId?.startsWith('sen/cards/') && !image) {
      await prisma.wordCard.updateMany({ where: { id: card.id }, data: { imagePublicId: null, imageVersion: null } });
      linksUpdated += 1;
    } else if (!dryRun && image && (card.imagePublicId !== image.public_id || card.imageVersion !== image.version)) {
      await prisma.wordCard.updateMany({ where: { id: card.id }, data: { imagePublicId: image.public_id, imageVersion: image.version } });
      linksUpdated += 1;
    }

    const signId = `sen/signs/${card.key}`;
    expected.add(signId);
    const sign = signs.get(signId);
    if (!dryRun && card.signPublicId?.startsWith('sen/signs/') && !sign) {
      await prisma.wordCard.updateMany({ where: { id: card.id }, data: { signPublicId: null, signVersion: null } });
      linksUpdated += 1;
    } else if (!dryRun && sign && (card.signPublicId !== sign.public_id || card.signVersion !== sign.version)) {
      await prisma.wordCard.updateMany({ where: { id: card.id }, data: { signPublicId: sign.public_id, signVersion: sign.version } });
      linksUpdated += 1;
    }
  }

  for (const translation of translations) {
    const audioId = `sen/audio/${translation.language}/${translation.card.key}`;
    expected.add(audioId);
    const resource = audio.get(audioId);
    if (!dryRun && translation.audioPublicId?.startsWith('sen/audio/') && !resource) {
      await prisma.cardTranslation.updateMany({ where: { cardId: translation.cardId, language: translation.language }, data: { audioPublicId: null, audioVersion: null } });
      linksUpdated += 1;
    } else if (!dryRun && resource && (translation.audioPublicId !== resource.public_id || translation.audioVersion !== resource.version)) {
      await prisma.cardTranslation.updateMany({ where: { cardId: translation.cardId, language: translation.language }, data: { audioPublicId: resource.public_id, audioVersion: resource.version } });
      linksUpdated += 1;
    }
  }

  for (const card of cards) {
    for (const language of languages) {
      const audioId = `sen/audio/${language}/${card.key}`;
      expected.add(audioId);
      if (!audio.has(audioId)) missingAudio.get(language)!.push(card.key);
    }
  }

  for (const activity of activities) {
    const imageId = `sen/routines/${activity.key}`;
    expected.add(imageId);
    const resource = routineImages.get(imageId);
    if (!resource) missingRoutines.push(activity.key);
    if (!dryRun && activity.imagePublicId?.startsWith('sen/routines/') && !resource) {
      await prisma.routineActivity.updateMany({ where: { id: activity.id }, data: { imagePublicId: null, imageVersion: null } });
      linksUpdated += 1;
    } else if (!dryRun && resource && (activity.imagePublicId !== resource.public_id || activity.imageVersion !== resource.version)) {
      await prisma.routineActivity.updateMany({ where: { id: activity.id }, data: { imagePublicId: resource.public_id, imageVersion: resource.version } });
      linksUpdated += 1;
    }
  }

  const unmatchedFiles = [...imageResources, ...audioResources, ...signResources, ...routineResources]
    .map(({ public_id }) => public_id)
    .filter((publicId) => !expected.has(publicId));
  console.log(JSON.stringify({
    dryRun,
    linksUpdated,
    missingImages,
    missingAudio: Object.fromEntries(missingAudio),
    missingRoutineImages: missingRoutines,
    unmatchedFiles,
  }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
