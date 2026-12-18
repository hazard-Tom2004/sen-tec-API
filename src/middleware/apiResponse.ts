import type { RequestHandler } from 'express';

const messages: Record<string, string> = {
  'POST /auth/register': 'Account created successfully.',
  'POST /auth/login': 'Signed in successfully.',
  'POST /auth/refresh': 'Session refreshed successfully.',
  'POST /auth/logout': 'Signed out successfully.',
  'POST /auth/forgot-password': 'If that email has an account, a reset link is on its way.',
  'POST /auth/reset-password': 'Password reset successfully. Sign in using your new password.',
  'GET /auth/me': 'Account details retrieved successfully.',
  'PATCH /auth/me': 'Account preferences updated successfully.',
  'POST /auth/logout-all': 'All sessions signed out successfully.',
  'POST /auth/change-password': 'Password changed successfully.',
  'DELETE /auth/account': 'Account deleted successfully.',
  'GET /languages': 'Available languages retrieved successfully.',
  'GET /children': 'Child profiles retrieved successfully.',
  'POST /children': 'Child profile created successfully.',
  'GET /children/:id': 'Child profile retrieved successfully.',
  'PATCH /children/:id': 'Child profile updated successfully.',
  'DELETE /children/:id': 'Child profile deleted successfully.',
  'GET /children/:childId/settings': 'Sensory settings retrieved successfully.',
  'PATCH /children/:childId/settings': 'Sensory settings updated successfully.',
  'GET /children/:childId/routines': 'Child routines retrieved successfully.',
  'GET /children/:childId/routines/today': "Today's routines retrieved successfully.",
  'GET /children/:childId/routines/templates': 'Routine templates retrieved successfully.',
  'POST /children/:childId/routines/from-template/:templateId': 'Routine copied from template successfully.',
  'POST /children/:childId/routines': 'Routine created successfully.',
  'GET /children/:childId/routines/:routineId': 'Routine retrieved successfully.',
  'PATCH /children/:childId/routines/:routineId': 'Routine updated successfully.',
  'PUT /children/:childId/routines/:routineId/steps': 'Routine steps updated successfully.',
  'DELETE /children/:childId/routines/:routineId': 'Routine deleted successfully.',
  'GET /children/:childId/catalog': 'Child catalogue retrieved successfully.',
  'POST /children/:childId/personal-cards/:cardKey/upload-signature': 'Private media upload signatures created successfully.',
  'PUT /children/:childId/personal-cards/:cardKey': 'Personal card updated successfully.',
  'DELETE /children/:childId/personal-cards/:cardKey': 'Personal card media deleted successfully.',
  'GET /tips': 'Parent tips retrieved successfully.',
  'POST /children/:childId/progress': 'Progress events synced successfully.',
  'GET /children/:childId/progress/summary': 'Progress summary retrieved successfully.',
  'GET /children/:childId/progress/summary.pdf': 'Progress summary PDF generated successfully.',
  'GET /admin/cards': 'Content cards retrieved successfully.',
  'PATCH /admin/cards/:id': 'Content card updated successfully.',
  'PUT /admin/cards/:id/translations/:language': 'Card translation saved successfully.',
  'PUT /admin/groups/:id/translations/:language': 'Group translation saved successfully.',
  'GET /admin/content/coverage': 'Content coverage retrieved successfully.',
  'GET /admin/tips': 'Parent tips retrieved successfully.',
  'POST /admin/tips': 'Parent tip created successfully.',
  'PUT /admin/tips/:id/translations/:language': 'Tip translation saved successfully.',
  'DELETE /admin/tips/:id': 'Parent tip deleted successfully.',
  'GET /admin/boards': 'Boards retrieved successfully.',
  'POST /admin/boards': 'Board created successfully.',
  'PATCH /admin/boards/:id': 'Board updated successfully.',
  'DELETE /admin/boards/:id': 'Board deleted successfully.',
  'PUT /admin/boards/:id/translations/:language': 'Board translation saved successfully.',
  'PUT /admin/boards/:id/items': 'Board items replaced successfully.',
};

function routeKey(req: Parameters<RequestHandler>[0]) {
  const route = req.route?.path;
  let path = (route ? `${req.baseUrl}${route}` : req.path).replace(/^\/api\/v1/, '');
  for (const [key, value] of Object.entries(req.params)) {
    const values = Array.isArray(value) ? value : [value];
    for (const item of values) path = path.replace(`/${encodeURIComponent(item)}`, `/:${key}`);
  }
  return `${req.method} ${path}`;
}

/** Adds HTTP status and a route-specific message without changing existing payload fields. */
export const apiResponse: RequestHandler = (req, res, next) => {
  const originalJson = res.json.bind(res);
  res.json = ((body: unknown) => {
    if (res.statusCode >= 400) return originalJson(body);

    const statusCode = res.statusCode;
    const message = messages[routeKey(req)] ?? 'Request completed successfully.';
    const payload = body && typeof body === 'object' && !Array.isArray(body)
      ? body as Record<string, unknown>
      : { data: body };

    return originalJson({ ...payload, statusCode, message });
  }) as typeof res.json;

  // A 204 response cannot contain a JSON body, so convert it to 200 with a confirmation.
  const originalEnd = res.end.bind(res);
  res.end = ((chunk?: unknown, ...args: unknown[]) => {
    if (res.statusCode === 204) {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      return originalEnd(JSON.stringify({ statusCode: 200, message: messages[routeKey(req)] ?? 'Request completed successfully.' }));
    }
    return originalEnd(chunk as never, ...args as never[]);
  }) as typeof res.end;

  next();
};
