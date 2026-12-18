import type { RequestHandler } from "express";
import { z } from "zod";
import { ButtonSize, ColourTheme, Pace } from "../../generated/prisma/client";
import { notFound } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { currentUser } from "../../middleware/auth";

const childParam = z.object({ childId: z.uuid() });
const settingsSchema = z
  .object({
    soundEnabled: z.boolean(),
    soundVolume: z.number().int().min(0).max(100),
    animationEnabled: z.boolean(),
    colourTheme: z.enum(ColourTheme),
    buttonSize: z.enum(ButtonSize),
    pace: z.enum(Pace),
  })
  .partial()
  .refine(
    (value) => Object.keys(value).length > 0,
    "Choose at least one setting to change.",
  );

export const getSettingsController: RequestHandler = async (req, res) => {
  const { childId } = childParam.parse(req.params);
  const settings = await prisma.sensorySettings.findFirst({ where: { childId, child: { parentId: currentUser(req).id } } });
  if (!settings) throw notFound('That child profile');
  res.json({ settings });
};
export const updateSettingsController: RequestHandler = async (req, res) => {
  const { childId } = childParam.parse(req.params);
  const data = settingsSchema.parse(req.body);
  const parentId = currentUser(req).id;
  const updated = await prisma.sensorySettings.updateMany({ where: { childId, child: { parentId } }, data });
  if (!updated.count) throw notFound('That child profile');
  res.json({ settings: await prisma.sensorySettings.findFirstOrThrow({ where: { childId, child: { parentId } } }) });
};
