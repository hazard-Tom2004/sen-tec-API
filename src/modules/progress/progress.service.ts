import { z } from 'zod';
import { env } from '../../config/env';
import { prisma } from "../../lib/prisma";
import { pickTranslation } from "../../lib/translations";
import { requireOwnedChild } from "../children/children.service";
import { ProgressEventType } from "../../generated/prisma/client";

export interface IncomingEvent {
  id: string;
  type: ProgressEventType;
  cardId?: string | undefined;
  routineId?: string | undefined;
  occurredAt?: Date | undefined;
}

const DAY_MS = 86_400_000;
const TOP_CARDS = 5;
const eventSchema = z.object({
  id: z.uuid(),
  type: z.enum(ProgressEventType),
  cardId: z.uuid().optional(),
  routineId: z.uuid().optional(),
  occurredAt: z.coerce.date().optional(),
}).refine(
  (event) => event.type === 'CARD_USED'
    ? Boolean(event.cardId) && !event.routineId
    : Boolean(event.routineId) && !event.cardId,
  'Each event must refer to exactly one matching card or routine.',
);

/**
 * Stores a batch of events, which the app may have queued while offline.
 * Event IDs are client-generated idempotency keys. Invalid references are reported without revealing other families' data.
 */
export async function recordEvents(
  parentId: string,
  childId: string,
  rawEvents: unknown[],
) {
  await requireOwnedChild(parentId, childId);

  const now = new Date();
  const earliestAllowed = new Date(now.getTime() - env.PROGRESS_RETENTION_DAYS * DAY_MS);
  const rejected: { index: number; code: string }[] = [];
  const parsedEvents: { index: number; event: IncomingEvent }[] = [];
  rawEvents.forEach((raw, index) => {
    const parsed = eventSchema.safeParse(raw);
    if (!parsed.success) {
      const invalidTime = parsed.error.issues.some((issue) => issue.path[0] === 'occurredAt');
      rejected.push({ index, code: invalidTime ? 'INVALID_TIME' : 'INVALID_EVENT' });
      return;
    }
    const eventTime = parsed.data.occurredAt;
    if (eventTime && (eventTime > now || eventTime < earliestAllowed)) {
      rejected.push({ index, code: 'INVALID_TIME' });
      return;
    }
    parsedEvents.push({ index, event: parsed.data });
  });

  const cardIds = [
    ...new Set(parsedEvents.flatMap(({ event }) => (event.cardId ? [event.cardId] : []))),
  ];
  const routineIds = [
    ...new Set(parsedEvents.flatMap(({ event }) => (event.routineId ? [event.routineId] : []))),
  ];
  const [cards, routines] = await Promise.all([
    prisma.wordCard.findMany({
      where: { id: { in: cardIds }, isActive: true },
      select: { id: true },
    }),
    prisma.routine.findMany({
      where: { id: { in: routineIds }, childId, child: { parentId } },
      select: { id: true },
    }),
  ]);
  const knownCards = new Set(cards.map((c) => c.id));
  const knownRoutines = new Set(routines.map((r) => r.id));

  const rows = parsedEvents.flatMap(({ index, event }) => {
    if (event.cardId && !knownCards.has(event.cardId)) {
      rejected.push({ index, code: 'UNKNOWN_CARD' });
      return [];
    }
    if (event.routineId && !knownRoutines.has(event.routineId)) {
      rejected.push({ index, code: 'UNKNOWN_ROUTINE' });
      return [];
    }
    return [{
      id: event.id,
      childId,
      type: event.type,
      cardId: event.cardId ?? null,
      routineId: event.routineId ?? null,
      occurredAt: event.occurredAt ?? now,
    }];
  });

  const inserted = rows.length ? await prisma.progressEvent.createMany({ data: rows, skipDuplicates: true }) : { count: 0 };
  return {
    accepted: inserted.count,
    duplicates: rows.length - inserted.count,
    rejected: rejected.sort((a, b) => a.index - b.index),
  };
}

export async function buildSummary(
  parentId: string,
  childId: string,
  days: number,
) {
  const child = await requireOwnedChild(parentId, childId);
  const to = new Date();
  const from = new Date(to.getTime() - days * DAY_MS);

  const events = await prisma.progressEvent.findMany({
    where: { childId, child: { parentId }, occurredAt: { gte: from } },
    select: { type: true, cardId: true, occurredAt: true },
  });

  const cardCounts = new Map<string, number>();
  const perDay = new Map<string, number>();
  const totals = { cardsUsed: 0, routinesStarted: 0, routinesCompleted: 0 };

  for (const event of events) {
    const day = event.occurredAt.toISOString().slice(0, 10);
    perDay.set(day, (perDay.get(day) ?? 0) + 1);

    if (event.type === "CARD_USED") {
      totals.cardsUsed += 1;
      if (event.cardId)
        cardCounts.set(event.cardId, (cardCounts.get(event.cardId) ?? 0) + 1);
    } else if (event.type === "ROUTINE_STARTED") totals.routinesStarted += 1;
    else totals.routinesCompleted += 1;
  }

  const topIds = [...cardCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, TOP_CARDS);
  const cards = await prisma.wordCard.findMany({
    where: { id: { in: topIds.map(([id]) => id) } },
    include: { translations: { where: { language: 'en' } } },
  });

  const daily = Array.from({ length: days }, (_, i) => {
    const date = new Date(to.getTime() - (days - 1 - i) * DAY_MS)
      .toISOString()
      .slice(0, 10);
    return { date, count: perDay.get(date) ?? 0 };
  });

  return {
    child: { name: child.name },
    period: { from, to, days },
    totals: { ...totals, activeDays: perDay.size },
    topCards: topIds.flatMap(([id, count]) => {
      const card = cards.find((c) => c.id === id);
      if (!card) return [];
      return [
        {
          cardId: id,
          key: card.key,
          text: pickTranslation(card.translations, 'en').translation?.text ?? card.key,
          count,
        },
      ];
    }),
    daily,
  };
}

export type ProgressSummary = Awaited<ReturnType<typeof buildSummary>>;
