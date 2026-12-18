# Routine Cards API

Node.js, TypeScript, Express 5, Prisma 7 and PostgreSQL. Media lives in Cloudinary.

## Setup

```bash
npm install                      # also generates the Prisma client
cp .env.example .env             # fill in DATABASE_URL, JWT_ACCESS_SECRET, Cloudinary keys
npm run db:seed                  # requires imported content for the "want" starter card
npm run dev
```

Database changes are hand-written SQL under `db/changes/`; apply the numbered files in order in the Neon SQL editor. Prisma migrations and schema push/pull are not part of this project workflow. `prisma/schema.prisma` is maintained by hand.

Production: `npm run build && npm start`. Health check: `GET /health`.

Tests need a local Postgres database whose database name ends in `_test` (default `routine_cards_test`, override with `TEST_DATABASE_URL`). Never point tests at the hosted Neon database. Apply `db/changes/*.sql` to that local test database using a local SQL client before running:

```bash
npm test
```

Run `npm run typecheck` and `npm run lint` for static checks.

## Content workflow

The initial 64 English cards and their groups are defined directly in `src/content/word-cards.ts` and inserted/upserted by `npm run db:seed`. The seed does not require an Excel workbook. It creates English card translations as unverified with no reviewer and leaves media fields untouched. The optional workbook importer remains available for importing a separately prepared content workbook; it requires the headers `No.`, `English word`, `Group`, `Polish`, `Romanian`, `Panjabi`, `Urdu`, `Arabic`, `Type`, `Personal card`, and `Embedded content key`. Empty translations are skipped. If using that importer, read the workbook by header, without converting it to CSV:

```bash
npm run content:import -- --file "C:/path/to/SenTEC Word List.xlsx" --dry-run
npm run content:import -- --file "C:/path/to/SenTEC Word List.xlsx"
```

The importer derives keys from English words, sorts by No., and imports the English word and the language columns. It ignores the Launch set, Makaton sign, Symbol and Audio status columns, never changes media fields or sign fields, and never deletes missing records. Translations are imported unverified with no reviewer; a reviewer name can be added later. Keep the source workbook unchanged; translations are still incoming for some languages.

Cloudinary naming and media sync:

- Card image: `sen/cards/{word-key}`
- Word audio: `sen/audio/{language-code}/{word-key}` (Romanian `ro` and Urdu `ur` recordings can be synced as received)
- Signs reserved for v2: `sen/signs/{word-key}`
- Routine picture: `sen/routines/{activity-key}`
- Private family media: `sen/family/{childId}/{cardKey}-image` and `sen/family/{childId}/{cardKey}-audio` (authenticated assets)

Routine picture keys created by the seed are: `wake-up`, `go-to-the-toilet`, `get-dressed`, `eat-breakfast`, `brush-teeth`, `put-on-shoes`, `put-on-coat`, `pick-up-bag`, `go-to-nursery`, `take-off-shoes-and-coat`, `wash-hands`, `snack-time`, `play`, `sit-at-the-table`, `eat`, `drink`, `tidy-up`, `sit-on-the-toilet`, `wipe`, `flush`, `dry-hands`, `turn-on-the-tap`, `wet-hands`, `use-soap`, `rub-hands`, `rinse-hands`, `take-off-clothes`, `get-in-the-bath`, `wash-body`, `get-out-of-the-bath`, `dry-body`, `put-on-pyjamas`, `read-a-story`, `go-to-bed`, `go-outside`, `play-at-the-park`, and `go-home`.

After uploading or replacing media, run `npm run content:sync-media` to link current public IDs and versions, clear links to files no longer present, and print missing/unmatched files. Use `--dry-run` to inspect the report without writing changes. URLs are generated centrally with Cloudinary version numbers for cache busting; private family assets use signed delivery URLs.

To change the ready-made routine library, edit `src/content/routine-templates.ts` and run `npm run db:seed`. The seed upserts the shared activity library and templates, replaces template steps transactionally, deactivates removed templates, and leaves child-owned routines alone. After deploying to Render, run `npm run build:seed && npm run db:seed:compiled` against the production service once the deploy is complete.

The app-facing endpoint and payload contract is in [`docs/frontend-contract.md`](docs/frontend-contract.md). Bruno requests for every API route are in `Sen_tec_routine_cards/Features`; set `access_token` and the relevant IDs in the `sen_tec` environment after registering/logging in.

## API and test requests

All endpoints are under `/api/v1`. See [`docs/frontend-contract.md`](docs/frontend-contract.md) for the current endpoint list, payloads, ownership behavior, success responses, and error codes. Bruno requests for auth are in `Sen_tec_routine_cards/Auth`; remaining parent, child, progress, routine, media, and admin requests are in `Sen_tec_routine_cards/Features`.

The `sen_tec` Bruno environment uses `http://localhost:4000/api/v1`; fill `access_token` and the resource ID variables from responses. Do not store production credentials or tokens in the collection.

- Access JWTs last 15 minutes; refresh tokens are random, stored as hashes, rotated on use, and replay revokes the token family.
- Admin routes recheck `ADMIN` in the database on each request. Child-scoped routes include the authenticated parent in their database filters and return 404 for another family's IDs.
- The six enabled account languages are `en`, `pl`, `ro`, `pa`, `ur`, and `ar`. Missing card translations fall back to English; audio remains paired with its own language text.
- Cards in the catalogue are active cards with an image.
- Progress days are UTC; the routine `today` route accepts the app's local weekday as `?day=0..6`.
- Account/child deletion first erases that child's authenticated Cloudinary family assets. If Cloudinary cannot erase them, the data deletion stops with 503 so the caller can retry.
