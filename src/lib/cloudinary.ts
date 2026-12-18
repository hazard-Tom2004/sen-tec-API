import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env';
import { AppError } from './errors';

cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true,
});

export type MediaKind = 'image' | 'audio';
const resourceType = { image: 'image', audio: 'video' } as const;
export const cloudinaryClient = cloudinary;

export async function deleteMedia(assets: { publicId: string; kind: MediaKind; authenticated?: boolean }[]) {
  for (const asset of assets) {
    const result = await cloudinary.uploader.destroy(asset.publicId, {
      resource_type: resourceType[asset.kind],
      type: asset.authenticated ? 'authenticated' : 'upload',
      invalidate: true,
    });
    if (result.result !== 'ok' && result.result !== 'not found') {
      throw new AppError(503, 'MEDIA_DELETE_FAILED', 'A media file could not be deleted. Please try again.');
    }
  }
}

export async function eraseChildMedia(childId: string) {
  const prefix = `sen/family/${childId}/`;
  try {
    for (const kind of ['image', 'video'] as const) {
      let nextCursor: string | undefined;
      do {
        const result = await cloudinary.api.resources({
          type: 'authenticated',
          resource_type: kind,
          prefix,
          max_results: 500,
          ...(nextCursor ? { next_cursor: nextCursor } : {}),
        });
        const ids = (result.resources as { public_id: string }[]).map((resource) => resource.public_id);
        if (ids.length) {
          const deletion = await cloudinary.api.delete_resources(ids, { resource_type: kind, type: 'authenticated', invalidate: true });
          if (!deletion.deleted || ids.some((id) => deletion.deleted[id] !== 'deleted' && deletion.deleted[id] !== 'not found')) {
            throw new Error('Cloudinary did not remove every private asset.');
          }
        }
        nextCursor = result.next_cursor;
      } while (nextCursor);
    }
  } catch (error) {
    throw new AppError(503, 'MEDIA_ERASURE_FAILED', 'Private media could not be erased. Your data was kept; please retry deletion.');
  }
}

function assetUrl(publicId: string, kind: MediaKind, version?: number | null, authenticated = false) {
  return cloudinary.url(publicId, {
    secure: true,
    resource_type: resourceType[kind],
    ...(kind === 'image' ? { fetch_format: 'auto', quality: 'auto', width: 600, crop: 'limit' } : { format: 'mp3' }),
    ...(version ? { version } : {}),
    ...(authenticated ? { type: 'authenticated', sign_url: true } : {}),
  });
}

export const imageUrl = (publicId: string, version?: number | null) => assetUrl(publicId, 'image', version);
export const audioUrl = (publicId: string, version?: number | null) => assetUrl(publicId, 'audio', version);
export const privateImageUrl = (publicId: string, version?: number | null) => assetUrl(publicId, 'image', version, true);
export const privateAudioUrl = (publicId: string, version?: number | null) => assetUrl(publicId, 'audio', version, true);
export const signUrl = (publicId: string, version?: number | null) => cloudinary.url(publicId, { secure: true, resource_type: 'video', ...(version ? { version } : {}) });

export function signedPersonalUpload(childId: string, cardKey: string, kind: MediaKind) {
  const folder = `sen/family/${childId}`;
  const publicId = `${cardKey}-${kind === 'image' ? 'image' : 'audio'}`;
  const timestamp = Math.floor(Date.now() / 1000);
  const type = 'authenticated';
  const params = { folder, public_id: publicId, timestamp, type };
  return {
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    resourceType: resourceType[kind],
    ...params,
    signature: cloudinary.utils.api_sign_request(params, env.CLOUDINARY_API_SECRET),
  };
}

export async function assertCloudinaryAsset(publicId: string, kind: MediaKind) {
  try {
    return await cloudinary.api.resource(publicId, { resource_type: resourceType[kind], type: 'authenticated' });
  } catch {
    throw new AppError(400, 'MEDIA_NOT_FOUND', 'The uploaded media could not be found in your private family folder.');
  }
}

