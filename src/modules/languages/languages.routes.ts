import { Router } from 'express';
import { listLanguagesController } from './languages.controller';

export const languagesRouter = Router();
languagesRouter.get('/', listLanguagesController);
