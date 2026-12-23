import {
  isAdminAuthenticated,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../_lib/auth.js';
import { getAnalyticsSnapshot, resetAnalytics } from '../_lib/analytics.js';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    if (!isAdminAuthenticated(req)) {
      sendJson(res, 401, { error: 'Authentication required.' });
      return;
    }

    if (req.method === 'GET') {
      const snapshot = await getAnalyticsSnapshot();
      sendJson(res, 200, snapshot);
      return;
    }

    if (req.method === 'DELETE') {
      const storage = await resetAnalytics();
      const snapshot = await getAnalyticsSnapshot();
      sendJson(res, 200, { reset: true, storage, snapshot });
      return;
    }

    res.setHeader('Allow', 'GET, DELETE');
    sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    console.error(
      '[api/admin/analytics] Error:',
      err instanceof Error ? err.message : 'unknown error'
    );
    sendJson(res, 500, { error: 'Unable to load live report right now.' });
  }
}
