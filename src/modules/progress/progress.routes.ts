import { Router } from 'express';
import { downloadProgressSummary, getProgressSummary, recordProgress } from './progress.controller';

export const progressRouter = Router({ mergeParams: true });
progressRouter.post('/', recordProgress);
progressRouter.get('/summary', getProgressSummary);
progressRouter.get('/summary.pdf', downloadProgressSummary);
