import { Router } from 'express';
import { getSettingsController, updateSettingsController } from './settings.controller';

export const settingsRouter = Router({ mergeParams: true });
settingsRouter.get('/', getSettingsController);
settingsRouter.patch('/', updateSettingsController);
