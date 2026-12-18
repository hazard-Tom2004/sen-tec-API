import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import { listTipsController } from './tips.controller';

export const tipsRouter = Router();
tipsRouter.use(requireAuth);
tipsRouter.get('/', listTipsController);
