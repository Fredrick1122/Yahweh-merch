import {
  getImageDebugMeta,
  isAdminAuthenticated,
  parseJsonBody,
  sanitizeHexColor,
  sanitizeImageUrl,
  sanitizeText,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../../_lib/auth.js';
import {
  ALL_SHIRT_SIZES,
  readCustomProducts,
  sanitizeStockMap,
  writeCustomProducts,
  type ProductRecord,
} from '../../_lib/store.js';

const VALID_CATEGORIES = new Set(['Typography', 'Illustration', 'Scripture']);

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function extractProductId(req: ApiRequest): string {
  const queryId = req.query?.id;
  if (typeof queryId === 'string' && queryId.trim()) {
    return sanitizeText(safeDecode(queryId), 80);
  }
  if (Array.isArray(queryId) && typeof queryId[0] === 'string' && queryId[0].trim()) {
    return sanitizeText(safeDecode(queryId[0]), 80);
  }
  try {
    const urlPath = (req.url || '').split('?')[0];
    const parts = urlPath.split('/').filter(Boolean);
    const last = parts[parts.length - 1] || '';
    return sanitizeText(safeDecode(last), 80);
  } catch {
    return '';
  }
}

function extractColorQuery(req: ApiRequest): string {
  const queryColor = req.query?.color;
  if (typeof queryColor === 'string' && queryColor.trim()) {
    return sanitizeText(safeDecode(queryColor), 40);
  }
  if (Array.isArray(queryColor) && typeof queryColor[0] === 'string') {
    return sanitizeText(safeDecode(queryColor[0]), 40);
  }
  try {
    const rawUrl = req.url || '';
    const qIdx = rawUrl.indexOf('?');
    if (qIdx >= 0) {
      const params = new URLSearchParams(rawUrl.slice(qIdx + 1));
      const c = params.get('color');
      if (c) return sanitizeText(c, 40);
    }
  } catch {
    // Ignore parse error
  }
  return '';
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    if (!isAdminAuthenticated(req)) {
      sendJson(res, 401, { error: 'Authentication required.' });
      return;
    }

    const id = extractProductId(req);
    if (!id) {
      sendJson(res, 400, { error: 'Missing design ID.' });
      return;
    }

    // Update design metadata, replace a variant's mockup image, or update variant color/price/stock
    if (req.method === 'PATCH' || req.method === 'PUT') {
      let body: Record<string, unknown>;
      try {
        body = await parseJsonBody(req, 3 * 1024 * 1024);
      } catch (err) {
        if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
          sendJson(res, 413, {
            error: 'Image upload is too large. Please compress under 350 KB.',
          });
          return;
        }
        sendJson(res, 400, { error: 'Invalid JSON request body.' });
        return;
      }

      const existing = await readCustomProducts();
      const target = existing.find((p) => p.id === id);
      if (!target) {
        sendJson(res, 404, { error: 'Design not found.' });
        return;
      }

      if (typeof body.name === 'string') {
        const nextName = sanitizeText(body.name, 70);
        if (nextName.length >= 2) target.name = nextName;
      }
      if (typeof body.scripture === 'string') {
        target.scripture = sanitizeText(body.scripture, 40) || undefined;
      }
      if (typeof body.description === 'string') {
        const nextDesc = sanitizeText(body.description, 260);
        if (nextDesc) target.description = nextDesc;
      }
      if (typeof body.category === 'string') {
        const cat = sanitizeText(body.category, 20);
        if (VALID_CATEGORIES.has(cat)) {
          target.category = cat as ProductRecord['category'];
        }
      }
      if (body.regularPrice !== undefined) {
        const rp = Number(body.regularPrice);
        if (Number.isFinite(rp) && rp >= 1 && rp <= 50000) {
          target.regularPrice = Math.round(rp);
        }
      }
      if (body.promoPrice !== undefined) {
        const pp = Number(body.promoPrice);
        if (Number.isFinite(pp) && pp >= 1 && pp <= 50000) {
          target.promoPrice = Math.round(pp);
        }
      }

      const targetColor = sanitizeText(body.targetColor, 40);
      let updatedVariant = target.variants[0];

      if (targetColor) {
        const vIdx = target.variants.findIndex(
          (v) => v.color.toLowerCase() === targetColor.toLowerCase()
        );
        if (vIdx < 0) {
          sendJson(res, 404, { error: `Color "${targetColor}" not found in this design.` });
          return;
        }
        const current = target.variants[vIdx];

        if (typeof body.color === 'string') {
          const nextColor = sanitizeText(body.color, 30);
          if (nextColor) {
            const clash = target.variants.findIndex(
              (v, i) => i !== vIdx && v.color.toLowerCase() === nextColor.toLowerCase()
            );
            if (clash >= 0) {
              sendJson(res, 409, {
                code: 'DUPLICATE_COLOR',
                error: `${nextColor} already exists for "${target.name}".`,
              });
              return;
            }
            current.color = nextColor;
          }
        }

        if (body.swatchHex !== undefined) {
          current.swatchHex = sanitizeHexColor(body.swatchHex);
        }

        if (body.image !== undefined) {
          const rawImg = typeof body.image === 'string' ? body.image.trim() : '';
          if (!rawImg) {
            sendJson(res, 400, { error: 'Please upload a valid mockup image.' });
            return;
          }
          if (rawImg.toLowerCase().startsWith('blob:')) {
            sendJson(res, 400, {
              error: 'Temporary blob URLs cannot be saved. Please re-upload the image.',
            });
            return;
          }
          const cleaned = sanitizeImageUrl(rawImg);
          if (!cleaned) {
            sendJson(res, 400, {
              error: 'Invalid or oversized mockup image. Upload a JPG, PNG, or WebP under 350 KB.',
            });
            return;
          }
          current.image = cleaned;
          current.sheetLayout = 'single';
          current.hasBackMockup = false;
        }

        if (body.variantRegularPrice !== undefined) {
          if (body.variantRegularPrice === null || body.variantRegularPrice === '') {
            delete current.regularPrice;
          } else {
            const vr = Number(body.variantRegularPrice);
            if (Number.isFinite(vr) && vr >= 1 && vr <= 50000) {
              current.regularPrice = Math.round(vr);
            }
          }
        }

        if (body.variantPromoPrice !== undefined) {
          if (body.variantPromoPrice === null || body.variantPromoPrice === '') {
            delete current.promoPrice;
          } else {
            const vp = Number(body.variantPromoPrice);
            if (Number.isFinite(vp) && vp >= 1 && vp <= 50000) {
              current.promoPrice = Math.round(vp);
            }
          }
        }

        if (body.stock !== undefined) {
          if (body.stock === null) {
            delete current.stock;
          } else {
            const nextStock = sanitizeStockMap(body.stock);
            if (nextStock) {
              current.stock = nextStock;
              for (const s of Object.keys(nextStock) as Array<(typeof ALL_SHIRT_SIZES)[number]>) {
                if (!target.sizes.includes(s)) target.sizes.push(s);
              }
              target.sizes.sort(
                (a, b) => ALL_SHIRT_SIZES.indexOf(a) - ALL_SHIRT_SIZES.indexOf(b)
              );
            } else {
              delete current.stock;
            }
          }
        }

        if (body.outOfStock !== undefined) {
          if (body.outOfStock === true) {
            current.outOfStock = true;
          } else {
            delete current.outOfStock;
          }
        }

        target.variants[vIdx] = current;
        updatedVariant = current;
      } else if (body.outOfStock !== undefined) {
        // Whole-design toggle when no targetColor is specified
        for (const v of target.variants) {
          if (body.outOfStock === true) {
            v.outOfStock = true;
          } else {
            delete v.outOfStock;
          }
        }
      }

      const storage = await writeCustomProducts(existing);

      // Re-read storage to verify persistence before responding OK
      const verifiedList = await readCustomProducts();
      const verifiedProduct = verifiedList.find((p) => p.id === target.id);
      const verifiedVariant = targetColor
        ? verifiedProduct?.variants.find(
            (v) => v.color.toLowerCase() === updatedVariant.color.toLowerCase()
          )
        : verifiedProduct?.variants[0];

      if (!verifiedProduct) {
        sendJson(res, 500, { error: 'Update failed verification in storage.' });
        return;
      }
      if (body.image !== undefined && (!verifiedVariant || !verifiedVariant.image)) {
        sendJson(res, 500, {
          error: 'Image saved, but verification failed: image was missing after re-read.',
        });
        return;
      }

      sendJson(res, 200, {
        product: verifiedProduct,
        variant: verifiedVariant,
        imageMeta: verifiedVariant ? getImageDebugMeta(verifiedVariant.image) : undefined,
        storage,
      });
      return;
    }

    // Delete single color variant (?color=Black) OR entire design group
    if (req.method === 'DELETE') {
      const colorToDelete = extractColorQuery(req);
      const existing = await readCustomProducts();
      const targetIdx = existing.findIndex((p) => p.id === id);
      if (targetIdx < 0) {
        sendJson(res, 404, { error: 'Design not found.' });
        return;
      }

      if (colorToDelete) {
        const needle = colorToDelete.trim().toLowerCase();
        const target = existing[targetIdx];
        const nextVariants = target.variants.filter(
          (v) => v.color.trim().toLowerCase() !== needle
        );
        if (nextVariants.length === target.variants.length) {
          sendJson(res, 404, { error: `Color "${colorToDelete}" not found.` });
          return;
        }
        if (nextVariants.length === 0) {
          existing.splice(targetIdx, 1);
          const storage = await writeCustomProducts(existing);
          sendJson(res, 200, { deleted: id, deletedColor: colorToDelete, product: null, storage });
          return;
        }
        target.variants = nextVariants;
        const storage = await writeCustomProducts(existing);
        sendJson(res, 200, { deleted: id, deletedColor: colorToDelete, product: target, storage });
        return;
      }

      existing.splice(targetIdx, 1);
      const storage = await writeCustomProducts(existing);
      sendJson(res, 200, { deleted: id, product: null, storage });
      return;
    }

    res.setHeader('Allow', 'PATCH, PUT, DELETE');
    sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'UNKNOWN_ERROR';
    console.error('[api/admin/products/[id]] Error:', msg);
    if (msg.startsWith('KV_WRITE_FAILED')) {
      sendJson(res, 500, {
        error: `Could not save changes to KV storage (${msg.replace('KV_WRITE_FAILED: ', '')}). Check your Upstash KV settings or try a smaller image.`,
      });
      return;
    }
    const code =
      err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
        ? err.code
        : '';
    sendJson(res, 500, {
      error: code
        ? `Unable to update design (${code}). Please try again.`
        : 'Unable to update design right now.',
    });
  }
}
