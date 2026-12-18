import ExcelJS from 'exceljs';
import path from 'node:path';
import { z } from 'zod';
import { prisma } from '../lib/prisma';

const languageColumns = [
  ['pl', 'Polish'], ['ro', 'Romanian'], ['pa', 'Panjabi'], ['ur', 'Urdu'], ['ar', 'Arabic'],
] as const;
const requiredHeaders = ['No.', 'English word', 'Group', 'Polish', 'Romanian', 'Panjabi', 'Urdu', 'Arabic', 'Type', 'Personal card', 'Embedded content key'];
const rowSchema = z.object({
  sortOrder: z.number().int().positive(),
  word: z.string().min(1),
  group: z.string().min(1),
  kind: z.enum(['WORD', 'PHRASE']),
  personalisable: z.boolean(),
  embeddedContentKey: z.string().nullable(),
  translations: z.record(z.string(), z.string()),
});
type ImportRow = z.infer<typeof rowSchema>;

function normalise(value: ExcelJS.CellValue | undefined): string {
  if (value === null || value === undefined) return '';
  const text = typeof value === 'object' && 'text' in value ? value.text : String(value);
  return text.trim().normalize('NFC');
}

function slug(value: string) {
  const result = value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!result) throw new Error(`Cannot make a content key from ${JSON.stringify(value)}.`);
  return result;
}

function rowToObject(row: ExcelJS.Row, headers: Map<string, number>) {
  return Object.fromEntries([...headers].map(([header, column]) => [header, normalise(row.getCell(column).value)]));
}

export function parseWordRows(sheet: ExcelJS.Worksheet): ImportRow[] {
  const headerCells = sheet.getRow(1).values as ExcelJS.CellValue[];
  const headers = new Map<string, number>();
  for (let column = 1; column < headerCells.length; column += 1) {
    const header = normalise(headerCells[column]);
    if (requiredHeaders.includes(header)) headers.set(header, column);
  }
  const missing = requiredHeaders.filter((header) => !headers.has(header));
  if (missing.length) throw new Error(`The "${sheet.name}" sheet is missing required header(s): ${missing.join(', ')}. Add these columns before importing.`);

  const parsed: ImportRow[] = [];
  const seenKeys = new Set<string>();
  const seenSortOrders = new Set<number>();
  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber += 1) {
    const raw = rowToObject(sheet.getRow(rowNumber), headers);
    if (!raw['English word'] && !raw['Group']) continue;
    const word = raw['English word'] ?? '';
    const type = (raw.Type ?? '').toLowerCase();
    if (!['word', 'phrase'].includes(type)) throw new Error(`Row ${rowNumber}: Type must be Word or Phrase.`);
    const sortOrder = Number(raw['No.']);
    const key = slug(word);
    if (seenKeys.has(key)) throw new Error(`Duplicate English word key "${key}" on row ${rowNumber}.`);
    if (!Number.isInteger(sortOrder) || sortOrder < 1 || seenSortOrders.has(sortOrder)) throw new Error(`Row ${rowNumber}: No. must be a unique positive integer.`);
    seenKeys.add(key);
    seenSortOrders.add(sortOrder);
    const translations: Record<string, string> = { en: word };
    for (const [language, header] of languageColumns) {
      const translation = (raw[header] ?? '').trim().normalize('NFC');
      if (translation) translations[language] = translation;
    }
    const result = rowSchema.safeParse({
      sortOrder,
      word,
      group: raw.Group,
      kind: type.toUpperCase(),
      personalisable: ['yes', 'true', 'y', '1'].includes((raw['Personal card'] ?? '').toLowerCase()),
      embeddedContentKey: raw['Embedded content key'] || null,
      translations,
    });
    if (!result.success) throw new Error(`Row ${rowNumber}: ${result.error.issues.map((issue) => issue.message).join('; ')}`);
    parsed.push(result.data);
  }
  return parsed;
}

function parseGroupRows(sheet?: ExcelJS.Worksheet) {
  if (!sheet) return new Map<string, Record<string, string>>();
  const values = sheet.getRow(1).values as ExcelJS.CellValue[];
  const headers = new Map<string, number>();
  for (let column = 1; column < values.length; column += 1) {
    const name = normalise(values[column]);
    if (name) headers.set(name, column);
  }
  if (!headers.has('Group')) throw new Error('The optional "Group names" sheet must have a Group header.');
  const groupColumn = headers.get('Group')!;
  const result = new Map<string, Record<string, string>>();
  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const groupName = normalise(row.getCell(groupColumn).value);
    if (!groupName) continue;
    const translations: Record<string, string> = {};
    for (const [header, column] of headers) {
      if (header === 'Group') continue;
      const translation = normalise(row.getCell(column).value);
      if (translation) translations[header.toLowerCase()] = translation;
    }
    result.set(groupName, translations);
  }
  return result;
}

export async function importWorkbook(
  workbook: ExcelJS.Workbook,
  options: { file?: string; dryRun?: boolean; reviewer?: string } = {},
) {
  const { file, dryRun = false, reviewer } = options;
  const words = workbook.getWorksheet('Word list');
  if (!words) throw new Error('Workbook must contain a "Word list" sheet.');
  const rows = parseWordRows(words);
  const groupTranslations = parseGroupRows(workbook.getWorksheet('Group names'));
  const groupOrder = [...new Set(rows.map(({ group }) => group))];
  const expectedKeys = new Set(rows.map(({ word }) => slug(word)));
  if (dryRun) {
    console.log(JSON.stringify({ file, dryRun, cards: rows.length, groups: groupOrder.length }, null, 2));
    return;
  }

  const existing = await prisma.wordCard.findMany({ select: { key: true } });
  const notInWorkbook = existing.map(({ key }) => key).filter((key) => !expectedKeys.has(key));
  console.log(JSON.stringify({ file, dryRun, cards: rows.length, groups: groupOrder.length, existingCardsNotInWorkbook: notInWorkbook }, null, 2));

  const existingGroups = await prisma.cardGroup.findMany({ select: { key: true } });
  const expectedGroups = new Set(groupOrder.map(slug));
  const groupsNotInWorkbook = existingGroups.map(({ key }) => key).filter((key) => !expectedGroups.has(key));

  for (const [sortOrder, label] of groupOrder.entries()) {
    const key = slug(label);
    const group = await prisma.cardGroup.upsert({
      where: { key },
      create: { key, sortOrder },
      update: { sortOrder },
      select: { id: true },
    });
    const englishName = groupTranslations.get(label)?.en ?? label;
    await prisma.groupTranslation.upsert({
      where: { groupId_language: { groupId: group.id, language: 'en' } },
      create: { groupId: group.id, language: 'en', name: englishName },
      update: { name: englishName },
    });
    for (const [language, name] of Object.entries(groupTranslations.get(label) ?? {})) {
      if (['en', 'pl', 'ro', 'pa', 'ur', 'ar'].includes(language) && language !== 'en') {
        await prisma.groupTranslation.upsert({
          where: { groupId_language: { groupId: group.id, language } },
          create: { groupId: group.id, language, name },
          update: { name },
        });
      }
    }
  }

  const groupIds = new Map((await prisma.cardGroup.findMany({ where: { key: { in: groupOrder.map(slug) } }, select: { id: true, key: true } })).map(({ id, key }) => [key, id]));
  for (const row of rows) {
    const key = slug(row.word);
    const groupId = groupIds.get(slug(row.group));
    if (!groupId) throw new Error(`Group "${row.group}" did not resolve to a database record.`);
    const card = await prisma.wordCard.upsert({
      where: { key },
      create: {
        key,
        groupId,
        sortOrder: row.sortOrder,
        kind: row.kind,
        personalisable: row.personalisable,
        embeddedContentKey: row.embeddedContentKey,
      },
      update: {
        groupId,
        sortOrder: row.sortOrder,
        kind: row.kind,
        personalisable: row.personalisable,
        embeddedContentKey: row.embeddedContentKey,
      },
      select: { id: true },
    });
    for (const [language, text] of Object.entries(row.translations)) {
      await prisma.cardTranslation.upsert({
        where: { cardId_language: { cardId: card.id, language } },
        create: { cardId: card.id, language, text, verified: Boolean(reviewer), reviewer: reviewer ?? null },
        update: { text, verified: Boolean(reviewer), reviewer: reviewer ?? null },
      });
    }
  }
  console.log(JSON.stringify({ importedCards: rows.length, groupsNotInWorkbook, existingCardsNotInWorkbook: notInWorkbook }, null, 2));
}

async function main() {
  const args = process.argv.slice(2);
  const option = (name: string) => { const index = args.indexOf(name); return index < 0 ? undefined : args[index + 1]; };
  const file = option('--file') ?? 'content/SenTEC Word List.xlsx';
  const dryRun = args.includes('--dry-run');
  const reviewer = option('--verified-by')?.trim();
  if (args.includes('--verified-by') && !reviewer) throw new Error('--verified-by requires a reviewer name.');

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(path.resolve(file));
  await importWorkbook(workbook, { file: path.resolve(file), dryRun, reviewer });
}

if (/importContent\.(?:ts|js)$/.test(process.argv[1] ?? '')) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }).finally(() => prisma.$disconnect());
}
