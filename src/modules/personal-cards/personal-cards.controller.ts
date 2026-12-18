import type { RequestHandler } from 'express';
import { z } from 'zod';
import { currentUser } from '../../middleware/auth';
import * as personalCards from './personal-cards.service';

const params = z.object({ childId: z.uuid(), cardKey: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80) });
const updateBody = z.object({ imagePublicId: z.string().min(1).optional(), audioPublicId: z.string().min(1).optional() }).refine((value) => value.imagePublicId || value.audioPublicId, 'Provide an image or audio public ID.');

export const getUploadSignature: RequestHandler = async (req, res) => {
  const { childId, cardKey } = params.parse(req.params);
  res.json({ uploads: await personalCards.createUploadSignatures(currentUser(req).id, childId, cardKey) });
};
export const putPersonalCard: RequestHandler = async (req, res) => {
  const { childId, cardKey } = params.parse(req.params);
  res.json({ override: await personalCards.updatePersonalCard(currentUser(req).id, childId, cardKey, updateBody.parse(req.body)) });
};
export const removePersonalCard: RequestHandler = async (req, res) => {
  const { childId, cardKey } = params.parse(req.params);
  await personalCards.deletePersonalCard(currentUser(req).id, childId, cardKey);
  res.status(204).end();
};
