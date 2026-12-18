import 'dotenv/config';
import { readdir } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { v2 as cloudinary } from 'cloudinary';

const LANGUAGES = ['en', 'pl', 'ro', 'pa', 'ur', 'ar'];
const AUDIO_EXTENSIONS = new Set(['.mp3', '.m4a', '.wav', '.ogg']);
const KEY_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const [language, folder] = args.filter((arg) => !arg.startsWith('--'));

  if (!language || !folder || !LANGUAGES.includes(language)) {
    console.error(
      `Usage: npm run media:upload-audio -- <${LANGUAGES.join('|')}> <folder> [--dry-run]`,
    );
    process.exit(1);
  }

  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!dryRun) {
    if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
      console.error(
        'Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in your .env file.',
      );
      process.exit(1);
    }
    cloudinary.config({
      cloud_name: CLOUDINARY_CLOUD_NAME,
      api_key: CLOUDINARY_API_KEY,
      api_secret: CLOUDINARY_API_SECRET,
      secure: true,
    });
  }

  const files = (await readdir(folder))
    .filter((file) => AUDIO_EXTENSIONS.has(extname(file).toLowerCase()))
    .sort();

  const seen = new Set<string>();
  const skipped: string[] = [];
  let uploaded = 0;

  for (const file of files) {
    const key = basename(file, extname(file));

    if (!KEY_PATTERN.test(key)) {
      skipped.push(`${file} (name must be lowercase letters, digits and hyphens)`);
      continue;
    }
    if (seen.has(key)) {
      skipped.push(`${file} (another file already uses the key "${key}")`);
      continue;
    }
    seen.add(key);

    const publicId = `sen/audio/${language}/${key}`;
    if (dryRun) {
      console.log(`would upload ${file} -> ${publicId}`);
      continue;
    }

    await cloudinary.uploader.upload(join(folder, file), {
      resource_type: 'video', // Cloudinary stores audio under "video"
      public_id: publicId,
      overwrite: true,
      invalidate: true,
    });
    uploaded += 1;
    console.log(`uploaded ${file} -> ${publicId}`);
  }

  console.log(
    dryRun
      ? `\nDry run: ${seen.size} file(s) ready, ${skipped.length} skipped. Nothing was uploaded.`
      : `\n${uploaded} uploaded, ${skipped.length} skipped.`,
  );
  if (skipped.length) console.log(`Skipped:\n- ${skipped.join('\n- ')}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});