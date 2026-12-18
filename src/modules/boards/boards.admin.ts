import { badRequest, notFound } from '../../lib/errors';
import { prisma } from '../../lib/prisma';
import { assertLanguageEnabled } from '../languages/languages.service';

export const listBoards = () => prisma.board.findMany({
  include: { translations: { orderBy: { language: 'asc' } }, items: { include: { card: { select: { id: true, key: true } } }, orderBy: { position: 'asc' } }, starterCard: { select: { id: true, key: true } } },
  orderBy: { sortOrder: 'asc' },
});

async function requireCatalogCard(cardId: string, starter = false) {
  const card = await prisma.wordCard.findFirst({
    where: { id: cardId, isActive: true, imagePublicId: { not: null } },
    select: { id: true },
  });
  if (!card) throw badRequest(
    starter
      ? 'Select an active card with an image as the board starter.'
      : 'Select an active card with an image.',
    starter ? 'BOARD_STARTER_INVALID' : 'BOARD_CARD_INVALID',
  );
  return card;
}

export async function createBoard(input: { key: string; sortOrder: number; starterCardId: string; title: string; language: string }) {
  await assertLanguageEnabled(input.language);
  const card = await requireCatalogCard(input.starterCardId, true);
  return prisma.board.create({
    data: {
      key: input.key,
      sortOrder: input.sortOrder,
      starterCardId: card.id,
      translations: { create: { language: input.language, title: input.title } },
    },
    include: { translations: true, items: true },
  });
}

export async function updateBoard(id: string, input: { sortOrder?: number; isActive?: boolean; starterCardId?: string }) {
  if (input.starterCardId) {
    await requireCatalogCard(input.starterCardId, true);
  }
  const result = await prisma.board.updateMany({ where: { id }, data: input });
  if (!result.count) throw notFound('That board');
  return prisma.board.findUniqueOrThrow({ where: { id }, include: { translations: true, items: { orderBy: { position: 'asc' } } } });
}

export async function deleteBoard(id: string) {
  const result = await prisma.board.deleteMany({ where: { id } });
  if (!result.count) throw notFound('That board');
}

export async function saveBoardTranslation(boardId: string, language: string, input: { title: string; verified: boolean; reviewer?: string }) {
  await assertLanguageEnabled(language);
  if (!await prisma.board.findUnique({ where: { id: boardId }, select: { id: true } })) throw notFound('That board');
  return prisma.boardTranslation.upsert({
    where: { boardId_language: { boardId, language } },
    create: { boardId, language, ...input },
    update: input,
  });
}

export async function replaceBoardItems(boardId: string, cardIds: string[]) {
  const uniqueIds = [...new Set(cardIds)];
  if (uniqueIds.length !== cardIds.length) throw badRequest('A board cannot contain the same card twice.', 'DUPLICATE_BOARD_CARD');
  const [board, cards] = await Promise.all([
    prisma.board.findUnique({ where: { id: boardId }, select: { id: true } }),
    prisma.wordCard.findMany({ where: { id: { in: uniqueIds }, isActive: true, imagePublicId: { not: null } }, select: { id: true } }),
  ]);
  if (!board) throw notFound('That board');
  if (cards.length !== uniqueIds.length) throw badRequest('Every board item must be an active card with an image.', 'BOARD_CARD_INVALID');
  await prisma.$transaction(async (tx) => {
    await tx.boardItem.deleteMany({ where: { boardId } });
    if (uniqueIds.length) await tx.boardItem.createMany({ data: uniqueIds.map((cardId, position) => ({ boardId, cardId, position })) });
  });
  return prisma.boardItem.findMany({ where: { boardId }, include: { card: { select: { id: true, key: true } } }, orderBy: { position: 'asc' } });
}
