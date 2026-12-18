import type { RequestHandler } from 'express';
import { listLanguages } from './languages.service';

export const listLanguagesController: RequestHandler = async (_req, res) => {
  res.json({ languages: await listLanguages() });
};
