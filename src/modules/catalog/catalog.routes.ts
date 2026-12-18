import { Router } from 'express';
import { getCatalog } from './catalog.controller';

export const catalogRouter = Router({ mergeParams: true });
catalogRouter.get('/', getCatalog);
