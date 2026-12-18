import type { RequestHandler } from 'express';
import { currentUser } from '../../middleware/auth';
import { accountLanguage } from '../languages/languages.service';
import { listTips } from './tips.service';

export const listTipsController: RequestHandler = async (req, res) => {
  const language = await accountLanguage(currentUser(req).id);
  res.json({ language, tips: await listTips(language) });
};
