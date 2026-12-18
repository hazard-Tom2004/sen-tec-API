import type { RequestHandler } from 'express';
import { z } from 'zod';
import { currentUser } from '../../middleware/auth';
import { buildCatalog } from './catalog.service';

const params = z.object({ childId: z.uuid() });

export const getCatalog: RequestHandler = async (req, res) => {
  const { childId } = params.parse(req.params);
  const catalog = await buildCatalog(currentUser(req).id, childId);
  const etag = catalog.catalogVersion;
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', 'private, no-cache');
  const clientTags = (req.get('If-None-Match') ?? '').split(',').map((tag) => tag.trim());
  if (clientTags.some((tag) => tag === etag || tag === `"${etag}"` || tag === `W/"${etag}"` || tag === '*')) {
    res.status(304).end();
    return;
  }
  res.json(catalog);
};
