import { badRequest, notFound } from "../../lib/errors";
import { eraseChildMedia } from "../../lib/cloudinary";
import { prisma } from "../../lib/prisma";
import type { AgeBand } from "../../generated/prisma/client";

const MAX_CHILDREN_PER_PARENT = 6;

const childSelect = {
  id: true,
  name: true,
  ageBand: true,
  createdAt: true,
} as const;

interface ChildInput {
  name: string;
  ageBand: AgeBand;
}

/**
 * Every child-scoped query starts here. Returning 404 for both "missing" and "someone else's"
 * stops one family from learning which ids exist in another.
 */
export async function requireOwnedChild(parentId: string, childId: string) {
  const child = await prisma.child.findFirst({
    where: { id: childId, parentId },
    select: { id: true, name: true, ageBand: true },
  });
  if (!child) throw notFound("That child profile");
  return child;
}

export const listChildren = (parentId: string) =>
  prisma.child.findMany({
    where: { parentId },
    select: childSelect,
    orderBy: { createdAt: "asc" },
  });

export async function createChild(parentId: string, input: ChildInput) {
  if (
    (await prisma.child.count({ where: { parentId } })) >=
    MAX_CHILDREN_PER_PARENT
  ) {
    throw badRequest(
      `You can add up to ${MAX_CHILDREN_PER_PARENT} child profiles.`,
      "CHILD_LIMIT",
    );
  }
  return prisma.child.create({
    data: { ...input, parentId, settings: { create: {} } },
    select: { ...childSelect, settings: true },
  });
}

export async function getChild(parentId: string, childId: string) {
  const child = await prisma.child.findFirst({
    where: { id: childId, parentId },
    select: { ...childSelect, settings: true },
  });
  if (!child) throw notFound("That child profile");
  return child;
}

export async function updateChild(
  parentId: string,
  childId: string,
  input: Partial<ChildInput>,
) {
  const changed = await prisma.child.updateMany({ where: { id: childId, parentId }, data: input });
  if (!changed.count) throw notFound("That child profile");
  return prisma.child.findFirstOrThrow({ where: { id: childId, parentId }, select: childSelect });
}

export async function deleteChild(parentId: string, childId: string) {
  await requireOwnedChild(parentId, childId);
  await eraseChildMedia(childId);
  await prisma.child.deleteMany({ where: { id: childId, parentId } });
}
