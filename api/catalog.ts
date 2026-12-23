import { sendJson, type ApiRequest, type ApiResponse } from './_lib/auth.js';
import { isPromoActiveNow, readCustomProducts } from './_lib/store.js';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    if (req.method !== 'GET') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }
    const customProducts = await readCustomProducts();
    sendJson(res, 200, {
      customProducts,
      promoActive: isPromoActiveNow(),
    });
  } catch {
    sendJson(res, 500, { error: 'Unable to load catalog right now.' });
  }
}
