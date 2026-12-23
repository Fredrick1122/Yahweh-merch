import { sendJson, type ApiRequest, type ApiResponse } from '../_lib/auth.js';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }
    sendJson(res, 200, { success: true });
  } catch {
    sendJson(res, 500, { error: 'Unable to sign out right now.' });
  }
}
