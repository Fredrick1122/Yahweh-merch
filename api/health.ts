import { sendJson, type ApiRequest, type ApiResponse } from './_lib/auth.js';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }
    sendJson(res, 200, { status: 'ok' });
  } catch {
    sendJson(res, 500, { error: 'Server error' });
  }
}
