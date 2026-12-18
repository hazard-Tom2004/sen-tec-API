import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth';
import * as controller from './admin.controller';

export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole(['ADMIN'], { recheck: true }));

adminRouter.get('/content/coverage', controller.getContentCoverage);
adminRouter.get('/cards', controller.listCards);
adminRouter.patch('/cards/:id', controller.updateCard);
adminRouter.put('/cards/:id/translations/:language', controller.saveCardTranslation);
adminRouter.put('/groups/:id/translations/:language', controller.saveGroupTranslation);

adminRouter.get('/tips', controller.listTips);
adminRouter.post('/tips', controller.createTip);
adminRouter.put('/tips/:id/translations/:language', controller.saveTipTranslation);
adminRouter.delete('/tips/:id', controller.deleteTip);

adminRouter.get('/boards', controller.listBoards);
adminRouter.post('/boards', controller.createBoard);
adminRouter.patch('/boards/:id', controller.updateBoard);
adminRouter.delete('/boards/:id', controller.deleteBoard);
adminRouter.put('/boards/:id/translations/:language', controller.saveBoardTranslation);
adminRouter.put('/boards/:id/items', controller.replaceBoardItems);
