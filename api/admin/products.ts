import {
  getImageDebugMeta,
  isAdminAuthenticated,
  parseJsonBody,
  sanitizeHexColor,
  sanitizeImageUrl,
  sanitizeText,
  sendJson,
  slugifyId,
  type ApiRequest,
  type ApiResponse,
} from '../_lib/auth.js';
import {
  ALL_SHIRT_SIZES,
  getStorageMode,
  readCustomProducts,
  sanitizeStockMap,
  writeCustomProducts,
  type ProductRecord,
  type ProductVariantRecord,
} from '../_lib/store.js';

const VALID_CATEGORIES = new Set(['Typography', 'Illustration', 'Scripture']);

function validateSingleImageInput(raw: unknown): {
  image: string;
  error?: string;
} {
  if (typeof raw !== 'string' || !raw.trim()) {
    return {
      image: '',
      error: 'Please upload a mockup image for this color before saving.',
    };
  }
  const trimmed = raw.trim();
  if (trimmed.toLowerCase().startsWith('blob:')) {
    return {
      image: '',
      error: 'Temporary browser blob URLs cannot be saved. Please re-upload the mockup image.',
    };
  }
  const cleaned = sanitizeImageUrl(trimmed);
  if (!cleaned) {
    return {
      image: '',
      error: 'Invalid or oversized mockup image. Upload a JPG, PNG, or WebP image (compressed under 350 KB) or paste an HTTPS URL.',
    };
  }
  return { image: cleaned };
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    if (!isAdminAuthenticated(req)) {
      sendJson(res, 401, { error: 'Authentication required.' });
      return;
    }

    if (req.method === 'GET') {
      const customProducts = await readCustomProducts();
      sendJson(res, 200, { products: customProducts, storage: getStorageMode() });
      return;
    }

    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    let body: Record<string, unknown>;
    try {
      body = await parseJsonBody(req, 3 * 1024 * 1024);
    } catch (err) {
      if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
        sendJson(res, 413, {
          error: 'Upload payload is too large. Please compress the mockup under 350 KB.',
        });
        return;
      }
      sendJson(res, 400, { error: 'Invalid JSON request body.' });
      return;
    }

    const existingList = await readCustomProducts();
    const existingDesignId = sanitizeText(body.existingDesignId, 80);
    const replaceExistingColor = body.replaceExistingColor === true;

    // Mode 1: Add a color variant to an existing design group
    if (existingDesignId) {
      const target = existingList.find((p) => p.id === existingDesignId);
      if (!target) {
        sendJson(res, 404, { error: 'Selected design group was not found.' });
        return;
      }

      const rawVariants = Array.isArray(body.variants) ? body.variants : [];
      const firstVariant =
        rawVariants.length > 0 && rawVariants[0] && typeof rawVariants[0] === 'object'
          ? (rawVariants[0] as Record<string, unknown>)
          : body;

      const color = sanitizeText(firstVariant.color, 30);
      if (!color) {
        sendJson(res, 400, { error: 'Please enter a color name.' });
        return;
      }

      const dupIdx = target.variants.findIndex(
        (v) => v.color.toLowerCase() === color.toLowerCase()
      );
      if (dupIdx >= 0 && !replaceExistingColor) {
        sendJson(res, 409, {
          code: 'DUPLICATE_COLOR',
          error: `${color} already exists for "${target.name}". Edit or replace it instead.`,
        });
        return;
      }

      const imageInput =
        typeof firstVariant.image === 'string' && firstVariant.image.trim()
          ? firstVariant.image
          : body.image;
      const imgCheck = validateSingleImageInput(imageInput);
      if (imgCheck.error) {
        sendJson(res, 400, { error: imgCheck.error });
        return;
      }

      const regOverride = Number(firstVariant.regularPrice);
      const promoOverride = Number(firstVariant.promoPrice);
      const stock = sanitizeStockMap(firstVariant.stock);

      const nextVariant: ProductVariantRecord = {
        color,
        swatchHex: sanitizeHexColor(firstVariant.swatchHex),
        image: imgCheck.image,
        ...(Number.isFinite(regOverride) && regOverride >= 1 && regOverride <= 50000
          ? { regularPrice: Math.round(regOverride) }
          : {}),
        ...(Number.isFinite(promoOverride) && promoOverride >= 1 && promoOverride <= 50000
          ? { promoPrice: Math.round(promoOverride) }
          : {}),
        ...(stock ? { stock } : {}),
        ...(firstVariant.outOfStock === true ? { outOfStock: true } : {}),
        frameBg: '#F5F4F0',
        sheetLayout: 'single',
        hasBackMockup: false,
      };

      if (dupIdx >= 0) {
        target.variants[dupIdx] = nextVariant;
      } else {
        target.variants.push(nextVariant);
      }

      if (stock) {
        for (const s of Object.keys(stock) as Array<(typeof ALL_SHIRT_SIZES)[number]>) {
          if (!target.sizes.includes(s)) target.sizes.push(s);
        }
        target.sizes.sort(
          (a, b) => ALL_SHIRT_SIZES.indexOf(a) - ALL_SHIRT_SIZES.indexOf(b)
        );
      }

      const storage = await writeCustomProducts(existingList);

      // Re-read storage to verify persistence before responding OK
      const verifiedList = await readCustomProducts();
      const verifiedProduct = verifiedList.find((p) => p.id === target.id);
      const verifiedVariant = verifiedProduct?.variants.find(
        (v) => v.color.toLowerCase() === color.toLowerCase()
      );
      if (!verifiedProduct || !verifiedVariant || !verifiedVariant.image) {
        sendJson(res, 500, {
          error: 'Product saved, but verification failed: mockup image was not returned from storage.',
        });
        return;
      }

      sendJson(res, dupIdx >= 0 ? 200 : 201, {
        product: verifiedProduct,
        variant: verifiedVariant,
        imageMeta: getImageDebugMeta(verifiedVariant.image),
        storage,
      });
      return;
    }

    // Mode 2: Create a brand new design group
    const name = sanitizeText(body.name, 70);
    const scripture = sanitizeText(body.scripture, 40);
    const categoryRaw = sanitizeText(body.category, 20);
    const category = VALID_CATEGORIES.has(categoryRaw)
      ? (categoryRaw as ProductRecord['category'])
      : 'Typography';
    const description = sanitizeText(body.description, 260);
    const regularPrice = Number(body.regularPrice);
    const promoPrice = Number(body.promoPrice);

    if (name.length < 2) {
      sendJson(res, 400, { error: 'Please enter a design name.' });
      return;
    }
    if (!Number.isFinite(regularPrice) || regularPrice < 1 || regularPrice > 50000) {
      sendJson(res, 400, { error: 'Please enter a valid regular price.' });
      return;
    }
    if (!Number.isFinite(promoPrice) || promoPrice < 1 || promoPrice > 50000) {
      sendJson(res, 400, { error: 'Please enter a valid promo price.' });
      return;
    }

    // Prevent creating a duplicate design group with the same name
    const duplicateDesign = existingList.find(
      (p) => p.name.toLowerCase() === name.toLowerCase()
    );
    if (duplicateDesign) {
      sendJson(res, 409, {
        code: 'DUPLICATE_DESIGN',
        existingDesignId: duplicateDesign.id,
        error: `"${duplicateDesign.name}" already exists. Switch to "Add color to existing design" to group new colors under it.`,
      });
      return;
    }

    const fallbackImageRaw =
      typeof body.image === 'string' && body.image.trim()
        ? body.image
        : typeof body.imageUrl === 'string'
          ? body.imageUrl
          : '';

    const rawVariants = Array.isArray(body.variants) ? body.variants : [];
    const variants: ProductVariantRecord[] = [];
    const seenColors = new Set<string>();
    const sizeSet = new Set<(typeof ALL_SHIRT_SIZES)[number]>(['S', 'M', 'L', 'XL', '2XL']);

    for (const v of rawVariants.slice(0, 12)) {
      if (!v || typeof v !== 'object') continue;
      const entry = v as Record<string, unknown>;
      const color = sanitizeText(entry.color, 30);
      if (!color) continue;
      const colorKey = color.toLowerCase();
      if (seenColors.has(colorKey)) {
        sendJson(res, 409, {
          code: 'DUPLICATE_COLOR',
          error: `Duplicate color "${color}" in the same design.`,
        });
        return;
      }
      seenColors.add(colorKey);

      const candidateRaw =
        typeof entry.image === 'string' && entry.image.trim()
          ? entry.image
          : fallbackImageRaw;
      const imgCheck = validateSingleImageInput(candidateRaw);
      if (imgCheck.error) {
        sendJson(res, 400, { error: `${color}: ${imgCheck.error}` });
        return;
      }

      const regOverride = Number(entry.regularPrice);
      const promoOverride = Number(entry.promoPrice);
      const stock = sanitizeStockMap(entry.stock);
      if (stock) {
        for (const s of Object.keys(stock) as Array<(typeof ALL_SHIRT_SIZES)[number]>) {
          sizeSet.add(s);
        }
      }

      variants.push({
        color,
        swatchHex: sanitizeHexColor(entry.swatchHex),
        image: imgCheck.image,
        ...(Number.isFinite(regOverride) && regOverride >= 1 && regOverride <= 50000
          ? { regularPrice: Math.round(regOverride) }
          : {}),
        ...(Number.isFinite(promoOverride) && promoOverride >= 1 && promoOverride <= 50000
          ? { promoPrice: Math.round(promoOverride) }
          : {}),
        ...(stock ? { stock } : {}),
        ...(entry.outOfStock === true ? { outOfStock: true } : {}),
        frameBg: '#F5F4F0',
        sheetLayout: 'single',
        hasBackMockup: false,
      });
    }

    if (variants.length === 0) {
      sendJson(res, 400, { error: 'Add at least one T-shirt color with a mockup image.' });
      return;
    }

    const sizes = ALL_SHIRT_SIZES.filter((s) => sizeSet.has(s));
    const newProduct: ProductRecord = {
      id: slugifyId(name),
      name,
      scripture: scripture || undefined,
      regularPrice: Math.round(regularPrice),
      promoPrice: Math.round(promoPrice),
      category,
      fit: 'Relaxed unisex fit',
      description:
        description || 'New YAHWEH MERCH release available in sizes S to 2XL.',
      sizes,
      variants,
      featured: false,
      defaultSide: 'front',
      isCustom: true,
      createdAt: new Date().toISOString(),
    };

    existingList.unshift(newProduct);
    const storage = await writeCustomProducts(existingList);

    // Re-read storage to verify persistence before confirming success
    const verifiedList = await readCustomProducts();
    const verifiedProduct = verifiedList.find((p) => p.id === newProduct.id);
    if (
      !verifiedProduct ||
      verifiedProduct.variants.length === 0 ||
      verifiedProduct.variants.some((v) => !v.image)
    ) {
      sendJson(res, 500, {
        error: 'Product saved, but verification failed: mockup image was not returned from storage.',
      });
      return;
    }

    sendJson(res, 201, {
      product: verifiedProduct,
      variant: verifiedProduct.variants[0],
      imageMeta: getImageDebugMeta(verifiedProduct.variants[0].image),
      storage,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'UNKNOWN_ERROR';
    console.error('[api/admin/products] Error:', msg);
    if (msg.startsWith('KV_WRITE_FAILED')) {
      sendJson(res, 500, {
        error: `Could not save to KV storage (${msg.replace('KV_WRITE_FAILED: ', '')}). Try a smaller compressed image or check KV credentials.`,
      });
      return;
    }
    sendJson(res, 500, { error: 'Unable to save design right now.' });
  }
}
