import { z } from 'zod';
import { LANGUAGE_CODE } from './translations';

export const languageCode = z.string().trim().toLowerCase().regex(LANGUAGE_CODE, 'Use a language code such as en, pl, ro, pa, ur or ar.');
export const idParam = z.object({ id: z.uuid() });
export const flag = z.union([z.boolean(), z.stringbool()]);
export const contentKey = z.string().trim().toLowerCase().regex(/^[a-z0-9_]{1,50}$/, 'Use lowercase letters, numbers and underscores.');

/** Review metadata shared by every translated content type. A verified translation must name its reviewer. */
export const reviewShape = { verified: flag.default(false), reviewer: z.string().trim().min(1).max(80).optional() };
type ReviewFields = { verified: boolean; reviewer?: string | undefined };
export const reviewerRequired: [check: (value: ReviewFields) => boolean, params: { message: string; path: string[] }] = [
  (value) => !value.verified || Boolean(value.reviewer),
  { message: 'Add the reviewer name before marking a translation as verified.', path: ['reviewer'] },
];
