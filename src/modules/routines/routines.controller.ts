import type { RequestHandler } from 'express';
import { z } from 'zod';
import { currentUser } from '../../middleware/auth';
import * as routines from './routines.service';

const childParam = z.object({ childId: z.uuid() });
const routineParam = z.object({ childId: z.uuid(), routineId: z.uuid() });
const templateParam = z.object({ childId: z.uuid(), templateId: z.uuid() });
const title = z.string().trim().min(1).max(60);
const step = z.object({ title: z.string().trim().min(1).max(40).optional(), activityId: z.uuid().optional() })
  .refine((value) => value.title || value.activityId, 'A step needs a title or routine activity.');
const days = z.array(z.int().min(0).max(6)).min(1).max(7).transform((value) => [...new Set(value)].sort());
const createBody = z.object({ title, daysOfWeek: days.default([0, 1, 2, 3, 4, 5, 6]), steps: z.array(step).default([]) });
const updateBody = z.object({ title: title.optional(), daysOfWeek: days.optional(), isActive: z.boolean().optional() })
  .refine((value) => Object.keys(value).length > 0, 'Provide a routine field to update.');
const stepsBody = z.object({ steps: z.array(step) });
const dayQuery = z.object({ day: z.coerce.number().int().min(0).max(6).optional() });

export const listChildRoutines: RequestHandler = async (req, res) => {
  const { childId } = childParam.parse(req.params);
  res.json({ routines: await routines.listRoutines(currentUser(req).id, childId) });
};
export const todayRoutines: RequestHandler = async (req, res) => {
  const { childId } = childParam.parse(req.params);
  const { day = new Date().getUTCDay() } = dayQuery.parse(req.query);
  res.json({ day, routines: await routines.listRoutines(currentUser(req).id, childId, day) });
};
export const listRoutineTemplates: RequestHandler = async (req, res) => {
  const { childId } = childParam.parse(req.params);
  res.json({ templates: await routines.listTemplates(currentUser(req).id, childId) });
};
export const createRoutine: RequestHandler = async (req, res) => {
  const { childId } = childParam.parse(req.params);
  res.status(201).json({ routine: await routines.createRoutine(currentUser(req).id, childId, createBody.parse(req.body)) });
};
export const copyRoutineTemplate: RequestHandler = async (req, res) => {
  const { childId, templateId } = templateParam.parse(req.params);
  res.status(201).json({ routine: await routines.copyTemplate(currentUser(req).id, childId, templateId) });
};
export const getRoutine: RequestHandler = async (req, res) => {
  const { childId, routineId } = routineParam.parse(req.params);
  res.json({ routine: await routines.getRoutine(currentUser(req).id, childId, routineId) });
};
export const updateRoutine: RequestHandler = async (req, res) => {
  const { childId, routineId } = routineParam.parse(req.params);
  res.json({ routine: await routines.updateRoutine(currentUser(req).id, childId, routineId, updateBody.parse(req.body)) });
};
export const replaceRoutineSteps: RequestHandler = async (req, res) => {
  const { childId, routineId } = routineParam.parse(req.params);
  res.json({ routine: await routines.replaceSteps(currentUser(req).id, childId, routineId, stepsBody.parse(req.body).steps) });
};
export const deleteRoutine: RequestHandler = async (req, res) => {
  const { childId, routineId } = routineParam.parse(req.params);
  await routines.deleteRoutine(currentUser(req).id, childId, routineId);
  res.status(204).end();
};
