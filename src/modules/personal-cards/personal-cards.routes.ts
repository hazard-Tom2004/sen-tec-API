import { Router } from 'express';
import { getUploadSignature, putPersonalCard, removePersonalCard } from './personal-cards.controller';

export const personalCardsRouter = Router({ mergeParams: true });
personalCardsRouter.post('/:cardKey/upload-signature', getUploadSignature);
personalCardsRouter.put('/:cardKey', putPersonalCard);
personalCardsRouter.delete('/:cardKey', removePersonalCard);
