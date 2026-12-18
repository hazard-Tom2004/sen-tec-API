import type { RequestHandler } from 'express';
import { z } from 'zod';
import { contentKey, idParam, languageCode, reviewShape, reviewerRequired } from '../../lib/schemas';
import * as cards from '../cards/cards.admin';
import * as tips from '../tips/tips.service';
import * as boards from '../boards/boards.admin';

const uuidId = z.object({ id: z.uuid() });
const transParams = z.object({ id: z.uuid(), language: languageCode });
const cardUpdate = z.object({
  isActive: z.boolean().optional(),
  signStatus: z.enum(['PENDING_LICENCE', 'APPROVED']).optional(),
  personalisable: z.boolean().optional(),
}).refine((input) => Object.keys(input).length > 0, 'Provide at least one card field to update.');
const cardTranslation = z.object({ text: z.string().trim().min(1).max(120), ...reviewShape }).refine(...reviewerRequired);
const groupTranslation = z.object({ name: z.string().trim().min(1).max(80) });
const tipTranslation = z.object({ title: z.string().trim().min(1).max(100), body: z.string().trim().min(1).max(600), ...reviewShape }).refine(...reviewerRequired);
const createTipBody = z.object({ key: contentKey });
const createBoardBody = z.object({ key: contentKey, sortOrder: z.number().int().nonnegative().default(0), starterCardId: z.uuid(), language: languageCode.default('en'), title: z.string().trim().min(1).max(80) });
const updateBoardBody = z.object({ sortOrder: z.number().int().nonnegative().optional(), isActive: z.boolean().optional(), starterCardId: z.uuid().optional() }).refine((input) => Object.keys(input).length > 0, 'Provide at least one board field to update.');
const boardTrans = z.object({ title: z.string().trim().min(1).max(80), ...reviewShape }).refine(...reviewerRequired);
const boardItems = z.object({ cardIds: z.array(z.uuid()).max(200) });

export const listCards: RequestHandler = async (_req, res) => res.json({ cards: await cards.adminListCards() });
export const updateCard: RequestHandler = async (req, res) => res.json({ card: await cards.updateCard(idParam.parse(req.params).id, cardUpdate.parse(req.body)) });
export const saveCardTranslation: RequestHandler = async (req, res) => { const { id, language } = transParams.parse(req.params); res.json({ translation: await cards.saveTranslation(id, language, cardTranslation.parse(req.body) ) }); };
export const saveGroupTranslation: RequestHandler = async (req, res) => { const { id, language } = transParams.parse(req.params); res.json({ translation: await cards.saveGroupTranslation(id, language, groupTranslation.parse(req.body).name) }); };
export const getContentCoverage: RequestHandler = async (_req, res) => res.json({ coverage: await cards.contentCoverage() });

export const listTips: RequestHandler = async (_req, res) => res.json({ tips: await tips.adminListTips() });
export const createTip: RequestHandler = async (req, res) => res.status(201).json({ tip: await tips.createTip(createTipBody.parse(req.body).key) });
export const saveTipTranslation: RequestHandler = async (req, res) => { const { id, language } = transParams.parse(req.params); res.json({ translation: await tips.saveTipTranslation(id, language, tipTranslation.parse(req.body)) }); };
export const deleteTip: RequestHandler = async (req, res) => { await tips.deleteTip(idParam.parse(req.params).id); res.status(204).end(); };

export const listBoards: RequestHandler = async (_req, res) => res.json({ boards: await boards.listBoards() });
export const createBoard: RequestHandler = async (req, res) => res.status(201).json({ board: await boards.createBoard(createBoardBody.parse(req.body)) });
export const updateBoard: RequestHandler = async (req, res) => res.json({ board: await boards.updateBoard(uuidId.parse(req.params).id, updateBoardBody.parse(req.body)) });
export const deleteBoard: RequestHandler = async (req, res) => { await boards.deleteBoard(uuidId.parse(req.params).id); res.status(204).end(); };
export const saveBoardTranslation: RequestHandler = async (req, res) => { const { id, language } = transParams.parse(req.params); res.json({ translation: await boards.saveBoardTranslation(id, language, boardTrans.parse(req.body)) }); };
export const replaceBoardItems: RequestHandler = async (req, res) => { const { cardIds } = boardItems.parse(req.body); res.json({ items: await boards.replaceBoardItems(uuidId.parse(req.params).id, cardIds) }); };
