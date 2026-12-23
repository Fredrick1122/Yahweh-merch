import {
  getAdminPassword,
  isAdminAuthenticated,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../_lib/auth.js';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    if (req.method !== 'GET') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }
    const envConfigured = Boolean(getAdminPassword());
    sendJson(res, 200, {
      envConfigured,
      claimed: envConfigured,
      authenticated: envConfigured && isAdminAuthenticated(req),
    });
  } catch {
    sendJson(res, 500, { error: 'Unable to check admin status.' });
  }
}
