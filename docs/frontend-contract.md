# Frontend contract

Base path: `/api/v1`. Send JSON with `Content-Type: application/json`. Successful JSON responses include `statusCode` and `message` in addition to the route payload. `204` handlers are converted to `200` JSON confirmations by the API response middleware. Validation failures return HTTP `400`; the common error shape is shown below. All `:id`, `:childId`, `:routineId`, and `:templateId` path values are UUIDs unless the route says otherwise.

Authenticated routes require `Authorization: Bearer <accessToken>`. Access tokens expire after `ACCESS_TOKEN_TTL_SECONDS` (default 900 seconds); refresh tokens are rotated and expire after `REFRESH_TOKEN_TTL_DAYS` (default 30 days). Store tokens in platform secure storage. `GET /languages` is public and requires no authentication.

## Response shapes

The following are the route payloads; successful JSON also has `statusCode` and `message` at the top level.

```ts
type User = { id: string; email: string; language: string; role: 'PARENT' | 'ADMIN'; createdAt: string };
type Tokens = { accessToken: string; refreshToken: string; expiresIn: number };
type Child = { id: string; name: string; ageBand: AgeBand; createdAt: string };
type Settings = { childId: string; soundEnabled: boolean; soundVolume: number; animationEnabled: boolean; colourTheme: ColourTheme; buttonSize: ButtonSize; pace: Pace; updatedAt: string };
type Activity = { id: string; key: string; title: string; sortOrder: number; image: { url: string } | null };
type Step = { id: string; position: number; title: string; activity: { id: string; key: string; title: string; image: { url: string } | null } | null };
type Routine = { id: string; childId: string | null; title: string; daysOfWeek: number[]; isActive: boolean; steps: Step[]; updatedAt: string };
type RoutineTemplate = Routine; // template has childId: null; ageBands are not included in the routine response.
type Board = { id: string; key: string; sortOrder: number; title: string; languageUsed: string; starterCard: Card; items: Card[] };
type Card = { id: string; key: string; groupKey: string; groupName: string; groupSortOrder: number; kind: 'WORD' | 'PHRASE'; sortOrder: number; image: { url: string }; text: string; languageUsed: string; audio: { url: string } | null; english: { text: string; audio: { url: string } | null }; verified: boolean; personalisable: boolean; isPersonalised: boolean; embeddedContentKey: string | null; sign: { url: string } | null };
type Group = { key: string; name: string; sortOrder: number };
type Catalog = { catalogVersion: string; language: { code: string; direction: 'LTR' | 'RTL'; script: 'Latn' | 'Guru' | 'Arab' }; groups: Group[]; cards: Card[]; routineActivities: Activity[]; routineTemplates: RoutineTemplate[]; routines: Routine[]; boards: Board[] };
type Tip = { id: string; key: string; title: string; body: string; language: string; isFallback: boolean };
type ProgressSummary = { child: { name: string }; period: { from: string; to: string; days: number }; totals: { cardsUsed: number; routinesStarted: number; routinesCompleted: number; activeDays: number }; topCards: { cardId: string; key: string; text: string; count: number }[]; daily: { date: string; count: number }[] };
type Upload = { cloudName: string; apiKey: string; resourceType: 'image' | 'video'; folder: string; public_id: string; timestamp: number; type: 'authenticated'; signature: string };
type ErrorResponse = { statusCode: number; error: { code: string; message: string; details?: { field: string; message: string }[] } };
```

Examples of envelope payloads:

```json
{ "user": { "id": "uuid", "email": "parent@example.com", "language": "en", "role": "PARENT", "createdAt": "ISO-8601" }, "tokens": { "accessToken": "…", "refreshToken": "…", "expiresIn": 900 }, "statusCode": 201, "message": "Account created successfully." }
{ "child": { "id": "uuid", "name": "Sam", "ageBand": "THREE_TO_FOUR", "createdAt": "ISO-8601" }, "statusCode": 201, "message": "Child profile created successfully." }
{ "settings": { "childId": "uuid", "soundEnabled": true, "soundVolume": 50, "animationEnabled": false, "colourTheme": "SOFT", "buttonSize": "LARGE", "pace": "SLOW", "updatedAt": "ISO-8601" }, "statusCode": 200, "message": "Sensory settings retrieved successfully." }
{ "catalogVersion": "sha256-hex", "language": { "code": "en", "direction": "LTR", "script": "Latn" }, "groups": [], "cards": [], "routineActivities": [], "routineTemplates": [], "routines": [], "boards": [], "statusCode": 200, "message": "Child catalogue retrieved successfully." }
{ "language": "en", "tips": [], "statusCode": 200, "message": "Parent tips retrieved successfully." }
{ "summary": { "child": { "name": "Sam" }, "period": { "from": "ISO-8601", "to": "ISO-8601", "days": 7 }, "totals": { "cardsUsed": 0, "routinesStarted": 0, "routinesCompleted": 0, "activeDays": 0 }, "topCards": [], "daily": [] }, "statusCode": 200, "message": "Progress summary retrieved successfully." }
{ "uploads": { "image": {}, "audio": {} }, "statusCode": 200, "message": "Private media upload signatures created successfully." }
{ "statusCode": 400, "error": { "code": "VALIDATION_ERROR", "message": "Please check the details you entered.", "details": [{ "field": "email", "message": "Enter a valid email address." }] } }
```

Routine response shapes: each routine has `id`, `childId`, `title`, `daysOfWeek`, `isActive`, `steps`, and `updatedAt`; template `childId` is `null`. Each step has `id`, zero-based `position`, `title`, and nullable `activity`. An activity has `id`, `key`, `title`, and nullable `image:{url}`. Activity library entries additionally carry `sortOrder`. Group entries have `key`, translated `name`, and `sortOrder`. Cards and boards use the exact shapes in the type definitions above. Group translation fallback is the account language, then English, then the group key. Board translations fall back to English; boards without a title or a catalogue-visible starter card are omitted.

## Enumerations and time conventions

- `language`: `en`, `pl`, `ro`, `pa`, `ur`, `ar`; the `pa` script is Gurmukhi. Direction/script are supplied by `GET /languages` and catalogue response.
- `ageBand`: `UNDER_3`, `THREE_TO_FOUR`, `FIVE_TO_SIX`, `SEVEN_PLUS`. This list is provisional until the client decides the age-band values.
- `colourTheme`: `SOFT`, `HIGH_CONTRAST`, `MONOCHROME`, `DARK`.
- `buttonSize`: `MEDIUM`, `LARGE`, `EXTRA_LARGE`.
- `pace`: `SLOW`, `NORMAL`.
- Progress event `type`: `CARD_USED` (requires `cardId`, excludes `routineId`), `ROUTINE_STARTED` and `ROUTINE_COMPLETED` (each requires `routineId`, excludes `cardId`).
- `daysOfWeek` and `?day=` use JavaScript UTC weekday numbering: Sunday `0`, Monday `1`, Tuesday `2`, Wednesday `3`, Thursday `4`, Friday `5`, Saturday `6`. Routine creation defaults to all seven days. `/today` defaults to the current UTC weekday.
- Progress `occurredAt` is an ISO date/time. Accepted values are no later than the current server time and no earlier than `PROGRESS_RETENTION_DAYS` days ago (default 365); omitted values use server receipt time.

## Validation and limits

| Field or resource | Rule enforced by the API |
| --- | --- |
| Email | Trimmed and lowercased; must be a valid email address. No additional length limit is set in the Zod schema. |
| Registration/reset password | At least 10 characters, at most 72 UTF-8 bytes, and includes at least one ASCII letter and one digit. |
| Login password | Non-empty; the registration password complexity rule is not applied at login. |
| Child name | Trimmed, 1–40 characters. |
| Children per account | 6 maximum. |
| Routine title | Trimmed, 1–60 characters. |
| Step title | Trimmed, 1–40 characters; if omitted, an activity title supplies it. Each step must have a title or `activityId`. |
| Routines per child | 30 maximum. |
| Steps per routine | 20 maximum. |
| Progress batch | 1–100 event entries. Each entry needs a client-generated UUID `id`. |
| Progress summary | `days` is an integer from 1 to 90; defaults to 7. |
| Settings | `soundVolume` is an integer from 0 to 100. PATCH requires at least one supported field. |
| Routine days | Array of 1–7 integers from 0 to 6; duplicates are removed and values sorted. |

## Endpoints

Unless specified otherwise, success JSON has the route payload plus `statusCode` and `message`.

### Authentication and languages

| Method and path | Request | Success and relevant errors |
| --- | --- | --- |
| `POST /auth/register` | `{email,password,language}` | `201 {user,tokens}`. Errors: `VALIDATION_ERROR`, `LANGUAGE_UNAVAILABLE`, `EMAIL_TAKEN`, `RATE_LIMITED`. Welcome email is attempted asynchronously; provider failure does not fail registration. |
| `POST /auth/login` | `{email,password}` | `200 {user,tokens}`. Invalid or locked account both return `401 INVALID_CREDENTIALS` with the same message. Also `RATE_LIMITED`. |
| `POST /auth/refresh` | `{refreshToken}` | `200 {tokens}` with a rotated refresh token; old token is invalidated. Invalid/replayed token returns `401 UNAUTHORIZED` in current code. |
| `POST /auth/logout` | `{refreshToken}` | `200` confirmation; revokes its token family. |
| `POST /auth/forgot-password` | `{email}` | `202` generic confirmation regardless of account existence; reset email is attempted asynchronously. |
| `POST /auth/reset-password` | `{token,password,confirmPassword}` | `200` confirmation, consumes reset link and revokes existing refresh sessions; invalid/expired token is `RESET_TOKEN_INVALID`. |
| `GET /auth/me` | — | `{user}`. |
| `PATCH /auth/me` | `{language}` | `{user}`; language must be one of the enabled languages. Refetch catalogue after success. |
| `POST /auth/logout-all` | — | `200` confirmation; revokes all refresh sessions. |
| `POST /auth/change-password` | `{currentPassword,newPassword}` | `{tokens}`; old sessions are revoked and a new session issued. |
| `DELETE /auth/account` | `{password}` | `200` confirmation; deletes private family media before account data. Media failure: `503 MEDIA_ERASURE_FAILED` and data remains. |
| `GET /languages` | No authentication | `{languages:[{code,name,nativeName,direction,script}]}`. |

Password-reset links are generated from `PASSWORD_RESET_URL` (default `routinecards://reset-password`) with the one-time token in its `token` query parameter; for example `routinecards://reset-password?token=...`. Configure the app to open that deep link, read `token`, then submit the token and matching password fields to `POST /auth/reset-password`. The link expires after `PASSWORD_RESET_TTL_MINUTES` (default 30 minutes).

### Children and settings

| Method and path | Request | Success and relevant errors |
| --- | --- | --- |
| `GET /children` | — | `{children:Child[]}`. |
| `POST /children` | `{name,ageBand}` | `201 {child: Child & {settings:Settings}}`; `CHILD_LIMIT`. |
| `GET /children/:id` | — | `{child:Child & {settings:Settings}}`; missing/other-family child returns `404 NOT_FOUND`. |
| `PATCH /children/:id` | `{name?,ageBand?}` | `{child:Child}`; non-empty fields are not required by this schema. |
| `DELETE /children/:id` | — | `200` confirmation; erases family Cloudinary assets first, then rows. Failure: `503 MEDIA_ERASURE_FAILED`. |
| `GET /children/:childId/settings` | — | `{settings:Settings}`. |
| `PATCH /children/:childId/settings` | Any non-empty subset of `soundEnabled`, `soundVolume`, `animationEnabled`, `colourTheme`, `buttonSize`, `pace` | `{settings:Settings}`. |

Every child-scoped lookup includes the authenticated parent's ID in its database query. A missing or other-family child/routine returns `404`, not `403`.

### Catalogue, routines, personal cards, progress, and tips

| Method and path | Request | Success and relevant errors |
| --- | --- | --- |
| `GET /children/:childId/catalog` | Optional `If-None-Match` | Full `Catalog`; active cards with an image only. ETag equals `catalogVersion`; response includes `Cache-Control: private, no-cache`. Exact matching ETag returns `304` with no body. |
| `GET /children/:childId/routines` | — | `{routines:Routine[]}`. |
| `GET /children/:childId/routines/today?day=0..6` | Optional UTC weekday | `{day,routines:Routine[]}`. |
| `GET /children/:childId/routines/templates` | — | `{templates:RoutineTemplate[]}` filtered for child's age band; empty template age band includes every child. |
| `POST /children/:childId/routines` | `{title,daysOfWeek?,steps:[{title?,activityId?}]}` | `201 {routine}`; errors include `ROUTINE_LIMIT`, `ROUTINE_STEP_LIMIT`, `ACTIVITY_NOT_FOUND`. |
| `POST /children/:childId/routines/from-template/:templateId` | No body | `201 {routine}` independent copy; later template reseeding does not update the copy. |
| `GET /children/:childId/routines/:routineId` | — | `{routine}`. |
| `PATCH /children/:childId/routines/:routineId` | `{title?,daysOfWeek?,isActive?}` (at least one) | `{routine}`. |
| `PUT /children/:childId/routines/:routineId/steps` | `{steps:[{title?,activityId?}]}` | `{routine}`; max 20, errors include `ROUTINE_STEP_LIMIT`, `ACTIVITY_NOT_FOUND`. |
| `DELETE /children/:childId/routines/:routineId` | — | `200` confirmation. Static `/today` and `/templates` routes are registered before `/:routineId`. |
| `POST /children/:childId/personal-cards/:cardKey/upload-signature` | No body | `{uploads:{image:Upload,audio:Upload}}`. Card key is lowercase hyphenated text, max 80 characters. |
| `PUT /children/:childId/personal-cards/:cardKey` | `{imagePublicId?,audioPublicId?}`; at least one | `{override:ChildCardOverride}`; errors include `MEDIA_FOLDER_INVALID`, `MEDIA_NOT_FOUND`. |
| `DELETE /children/:childId/personal-cards/:cardKey` | — | `200` confirmation; private media is deleted before the override row. |
| `POST /children/:childId/progress` | `{events:[{id,type,cardId?,routineId?,occurredAt?}]}` | `202 {accepted,duplicates,rejected:[{index,code}]}`. Rejection codes: `INVALID_EVENT`, `INVALID_TIME`, `UNKNOWN_CARD`, `UNKNOWN_ROUTINE`. Existing IDs, including IDs owned by another family, count as duplicates without disclosing ownership. |
| `GET /children/:childId/progress/summary?days=7` | `days=1..90` | `{summary:ProgressSummary}` (English labels and card words). |
| `GET /children/:childId/progress/summary.pdf?days=7` | `days=1..90` | English PDF attachment, `application/pdf`; no JSON response body. |
| `GET /tips` | — | `{language,tips:Tip[]}` in account language with English fallback. |

The progress event kinds are `CARD_USED`, `ROUTINE_STARTED`, and `ROUTINE_COMPLETED`. The accepted `occurredAt` range is documented above. The generated event ID is the retry key: send the same ID again after a network failure and the API will count it as a duplicate, not update the row.

### Personal-card upload flow

1. Request `POST /children/:childId/personal-cards/:cardKey/upload-signature` while online and authenticated. The API fixes the folder and public ID and returns separate signatures for the image and audio.
2. Upload directly to Cloudinary using multipart form data and the returned parameters. Image endpoint: `https://api.cloudinary.com/v1_1/{cloudName}/image/upload`. Audio endpoint: `https://api.cloudinary.com/v1_1/{cloudName}/video/upload` (Cloudinary's `video` resource type is used for audio). Include `file`, `api_key`, `timestamp`, `signature`, `folder`, `public_id`, and `type=authenticated` from the corresponding signature object.
3. Signature timestamp is Unix seconds. Signature expiry window, accepted file MIME types, and maximum file size are UNVERIFIED: the backend does not set or validate these; confirm applicable Cloudinary account/API limits before implementing client-side constraints.
4. Confirm with `PUT /children/:childId/personal-cards/:cardKey`, sending the returned full public ID as `imagePublicId` and/or `audioPublicId`. The API verifies the fixed `sen/family/{childId}/` path and confirms the authenticated asset exists. Successful updates affect only that child's card override.

### Admin content

Admin endpoints require an `ADMIN` role that is rechecked against the database on each request. There are no admin endpoints for routine activities or routine templates.

| Method and path | Request | Success and relevant errors |
| --- | --- | --- |
| `GET /admin/cards` | — | `{cards}`. |
| `PATCH /admin/cards/:id` | Any non-empty subset of `{isActive?,signStatus?,personalisable?}` | `{card}`. `signStatus` is `PENDING_LICENCE` or `APPROVED`. Signs are reserved for v2. |
| `PUT /admin/cards/:id/translations/:language` | `{text,verified,reviewer?}` | `{translation}`; if `verified:true`, reviewer is required. |
| `PUT /admin/groups/:id/translations/:language` | `{name}` | `{translation}`. |
| `GET /admin/content/coverage` | — | `{coverage:{languages:[{code,missingTranslations,missingAudio,unverified}],cardsMissingImage,routineActivitiesMissingImage}}`; active cards are counted. |
| `GET /admin/boards` | — | `{boards}`. |
| `POST /admin/boards` | `{key,sortOrder?,starterCardId,language?,title}` | `201 {board}`; starter must be active and have an image. |
| `PATCH /admin/boards/:id` | Non-empty subset `{sortOrder?,isActive?,starterCardId?}` | `{board}`. |
| `DELETE /admin/boards/:id` | — | `200` confirmation. |
| `PUT /admin/boards/:id/translations/:language` | `{title,verified,reviewer?}` | `{translation}`. |
| `PUT /admin/boards/:id/items` | `{cardIds:string[]}` max 200 | `{items}`; each card must be active and have an image; duplicate IDs return `DUPLICATE_BOARD_CARD`. |
| `GET /admin/tips` | — | `{tips}`. |
| `POST /admin/tips` | `{key}` | `201 {tip}`. |
| `PUT /admin/tips/:id/translations/:language` | `{title,body,verified,reviewer?}` | `{translation}`; reviewer required when verified. |
| `DELETE /admin/tips/:id` | — | `200` confirmation. |

## Client rules

- Refresh tokens one request at a time; wait for a refresh to finish before retrying another request with a refresh token.
- Sign out if a session endpoint returns `INVALID_REFRESH_TOKEN` or `TOKEN_REUSE`. The current refresh implementation returns `UNAUTHORIZED` for invalid, expired, or replayed refresh tokens; sign out on that response as well.
- On `RATE_LIMITED`, wait for the integer seconds in the `Retry-After` response header before retrying.
- Refetch the catalogue after `PATCH /auth/me` changes language and after any routine or personal-card write.
- Cache the catalogue by `catalogVersion`. Queue progress events offline with their stable client-generated IDs. Routine and personal-card writes require a network connection.
- Keep all refresh/access tokens in secure device storage; do not put them in AsyncStorage.

## Error codes and rate limits

Common errors include `VALIDATION_ERROR` (with `details`), `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `INTERNAL_ERROR`, and `RATE_LIMITED`. Endpoint-specific codes are listed above. Rate-limited responses have HTTP `429`, code `RATE_LIMITED`, and a `Retry-After` header in seconds. Limits are 200 requests/minute for the API, 20 login requests/15 minutes, and 10 registration/forgot/reset requests/hour per client IP. A locked account is reported as `INVALID_CREDENTIALS`, the same as a wrong password.

## Content import and media notes

Run a dry run, then import:

```bash
npm run content:import -- --file "C:/path/to/SenTEC Word List.xlsx" --dry-run
npm run content:import -- --file "C:/path/to/SenTEC Word List.xlsx"
```

The importer derives keys from English words, sorts by No., and imports the English word and the language columns. It ignores the Launch set, Makaton sign, Symbol and Audio status columns, never changes media fields or sign fields, and never deletes missing records. Translations are imported unverified with no reviewer; a reviewer name can be added later. Keep the source workbook unchanged; translations are still incoming for some languages.

Signs are reserved for v2. The catalogue's `sign` field remains nullable and appears only when an administrator has approved a sign and the media exists. See the README content workflow for Cloudinary file naming and routine picture keys.
