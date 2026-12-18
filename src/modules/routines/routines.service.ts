import { notFound, badRequest } from '../../lib/errors';
import { imageUrl } from '../../lib/cloudinary';
import { prisma, Prisma } from '../../lib/prisma';
import { requireOwnedChild } from '../children/children.service';

const routineInclude = {
  steps: {
    orderBy: { position: 'asc' as const },
    include: { activity: true },
  },
} satisfies Prisma.RoutineInclude;
type RoutineWithSteps = Prisma.RoutineGetPayload<{ include: typeof routineInclude }>;

function presentRoutine(routine: RoutineWithSteps) {
  return {
    id: routine.id,
    childId: routine.childId,
    title: routine.title,
    daysOfWeek: routine.daysOfWeek,
    isActive: routine.isActive,
    steps: routine.steps.map((step) => ({
      id: step.id,
      position: step.position,
      title: step.title,
      activity: step.activity
        ? { id: step.activity.id, key: step.activity.key, title: step.activity.title, image: step.activity.imagePublicId ? { url: imageUrl(step.activity.imagePublicId, step.activity.imageVersion) } : null }
        : null,
    })),
    updatedAt: routine.updatedAt,
  };
}

async function ownedChild(parentId: string, childId: string) {
  return requireOwnedChild(parentId, childId);
}

async function loadOwnedRoutine(parentId: string, childId: string, routineId: string) {
  const routine = await prisma.routine.findFirst({
    where: { id: routineId, childId, child: { parentId } },
    include: routineInclude,
  });
  if (!routine) throw notFound('That routine');
  return routine;
}

async function enforceRoutineLimit(tx: Prisma.TransactionClient, childId: string, parentId: string) {
  const count = await tx.routine.count({ where: { childId, child: { parentId }, templateKey: null } });
  if (count >= 30) throw badRequest('A child can have up to 30 routines.', 'ROUTINE_LIMIT');
}

export async function listRoutines(parentId: string, childId: string, day?: number) {
  await ownedChild(parentId, childId);
  const routines = await prisma.routine.findMany({
    where: { childId, child: { parentId }, templateKey: null, ...(day !== undefined ? { daysOfWeek: { has: day } } : {}) },
    include: routineInclude,
    orderBy: { createdAt: 'asc' },
  });
  return routines.map(presentRoutine);
}

export async function listTemplates(parentId: string, childId: string) {
  const child = await ownedChild(parentId, childId);
  const templates = await prisma.routine.findMany({
    where: {
      childId: null,
      templateKey: { not: null },
      isActive: true,
      OR: [{ ageBands: { isEmpty: true } }, { ageBands: { has: child.ageBand } }],
    },
    include: routineInclude,
    orderBy: { title: 'asc' },
  });
  return templates.map(presentRoutine);
}

export async function createRoutine(parentId: string, childId: string, input: { title: string; daysOfWeek: number[]; steps: { title?: string; activityId?: string }[] }) {
  await ownedChild(parentId, childId);
  if (input.steps.length > 20) throw badRequest('A routine can have up to 20 steps.', 'ROUTINE_STEP_LIMIT');
  const activityIds = [...new Set(input.steps.flatMap((step) => step.activityId ? [step.activityId] : []))];
  const activities = await prisma.routineActivity.findMany({ where: { id: { in: activityIds }, isActive: true }, select: { id: true, title: true } });
  if (activities.length !== activityIds.length) throw badRequest('One of the selected routine pictures is unavailable.', 'ACTIVITY_NOT_FOUND');
  const activityMap = new Map(activities.map((activity) => [activity.id, activity]));
  const stepData = input.steps.map((step, position) => ({
    position,
    title: step.title ?? activityMap.get(step.activityId!)!.title,
    activityId: step.activityId ?? null,
  }));

  const routine = await prisma.$transaction(async (tx) => {
    await enforceRoutineLimit(tx, childId, parentId);
    return tx.routine.create({ data: { childId, title: input.title, daysOfWeek: input.daysOfWeek, steps: { create: stepData } }, include: routineInclude });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  return presentRoutine(routine);
}

export async function copyTemplate(parentId: string, childId: string, templateId: string) {
  const child = await ownedChild(parentId, childId);
  const template = await prisma.routine.findFirst({
    where: { id: templateId, childId: null, templateKey: { not: null }, isActive: true, OR: [{ ageBands: { isEmpty: true } }, { ageBands: { has: child.ageBand } }] },
    include: routineInclude,
  });
  if (!template) throw notFound('That routine template');

  const routine = await prisma.$transaction(async (tx) => {
    await enforceRoutineLimit(tx, childId, parentId);
    return tx.routine.create({
      data: {
        childId,
        title: template.title,
        daysOfWeek: [...template.daysOfWeek],
        ageBands: [],
        steps: { create: template.steps.map(({ position, title, activityId }) => ({ position, title, activityId })) },
      },
      include: routineInclude,
    });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  return presentRoutine(routine);
}

export async function getRoutine(parentId: string, childId: string, routineId: string) {
  return presentRoutine(await loadOwnedRoutine(parentId, childId, routineId));
}

export async function updateRoutine(parentId: string, childId: string, routineId: string, input: { title?: string; daysOfWeek?: number[]; isActive?: boolean }) {
  const updated = await prisma.routine.updateMany({ where: { id: routineId, childId, templateKey: null, child: { parentId } }, data: input });
  if (!updated.count) throw notFound('That routine');
  return getRoutine(parentId, childId, routineId);
}

export async function replaceSteps(parentId: string, childId: string, routineId: string, steps: { title?: string; activityId?: string }[]) {
  const routine = await loadOwnedRoutine(parentId, childId, routineId);
  if (steps.length > 20) throw badRequest('A routine can have up to 20 steps.', 'ROUTINE_STEP_LIMIT');
  const activityIds = [...new Set(steps.flatMap((step) => step.activityId ? [step.activityId] : []))];
  const activities = await prisma.routineActivity.findMany({ where: { id: { in: activityIds }, isActive: true }, select: { id: true, title: true } });
  if (activities.length !== activityIds.length) throw badRequest('One of the selected routine pictures is unavailable.', 'ACTIVITY_NOT_FOUND');
  const activityMap = new Map(activities.map((activity) => [activity.id, activity]));
  const rows = steps.map((step, position) => ({ routineId, position, title: step.title ?? activityMap.get(step.activityId!)!.title, activityId: step.activityId ?? null }));

  await prisma.$transaction(async (tx) => {
    const claim = await tx.routine.updateMany({ where: { id: routine.id, childId, child: { parentId } }, data: { updatedAt: new Date() } });
    if (!claim.count) throw notFound('That routine');
    await tx.routineStep.deleteMany({ where: { routineId, routine: { childId, child: { parentId } } } });
    if (rows.length) await tx.routineStep.createMany({ data: rows });
  });
  return getRoutine(parentId, childId, routineId);
}

export async function deleteRoutine(parentId: string, childId: string, routineId: string) {
  const deleted = await prisma.routine.deleteMany({ where: { id: routineId, childId, templateKey: null, child: { parentId } } });
  if (!deleted.count) throw notFound('That routine');
}

