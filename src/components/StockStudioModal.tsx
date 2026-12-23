import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
} from 'react';
import {
  AlertTriangle,
  Ban,
  BarChart3,
  CheckCircle2,
  ImagePlus,
  Lock,
  LogOut,
  PackageCheck,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { AdminReportPanel } from './AdminReportPanel';
import {
  ALL_SHIRT_SIZES,
  BRAND_CONFIG,
  formatPrice,
  getVariantTotalStock,
  isVariantInStock,
  type ColorVariant,
  type Product,
  type ShirtSize,
} from '../data/catalog';

interface StockStudioModalProps {
  open: boolean;
  customProducts: Product[];
  onClose: () => void;
  onCatalogChanged: () => Promise<Product[]> | void;
}

interface AdminStatus {
  envConfigured: boolean;
  claimed: boolean;
  authenticated: boolean;
}

interface ImageUploadMeta {
  type: string;
  sizeKb: number;
  width: number;
  height: number;
}

type AdminTab = 'add' | 'manage' | 'report';
type FormMode = 'new-design' | 'add-color' | 'edit-variant';
type StockDraft = Partial<Record<ShirtSize, string>>;

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_SOURCE_BYTES = 12 * 1024 * 1024;
const MAX_COMPRESSED_BYTES = 350 * 1024;
const MAX_DIMENSION = 1000;

function dataUrlByteSize(dataUrl: string): number {
  const idx = dataUrl.indexOf(',');
  if (idx === -1) return 0;
  const b64 = dataUrl.slice(idx + 1);
  return Math.floor((b64.length * 3) / 4);
}

function describeImage(image: string): { type: string; sizeKb: number } {
  if (!image) return { type: 'none', sizeKb: 0 };
  if (image.startsWith('data:image/')) {
    const semi = image.indexOf(';');
    const mime = semi > 5 ? image.slice(5, semi) : 'image';
    return {
      type: `data URL (${mime})`,
      sizeKb: Math.max(1, Math.round(dataUrlByteSize(image) / 1024)),
    };
  }
  if (image.toLowerCase().startsWith('blob:')) return { type: 'blob URL (invalid)', sizeKb: 0 };
  if (image.startsWith('/assets/')) return { type: 'built-in asset', sizeKb: 0 };
  return { type: 'HTTPS URL', sizeKb: 0 };
}

/**
 * Resizes uploaded mockup to max 1000px longest side, compresses to WebP (fallback JPG)
 * quality 0.8 targeting under 350KB, and returns a persistent data URL.
 * Never returns a blob: URL.
 */
async function compressMockupImage(file: File): Promise<{
  dataUrl: string;
  meta: ImageUploadMeta;
}> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Please choose a JPG, PNG, or WebP mockup image.');
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error('File is too large (max 12 MB). Please choose a smaller image.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode this image file.'));
      el.src = objectUrl;
    });

    const natW = img.naturalWidth || 1;
    const natH = img.naturalHeight || 1;

    const encode = (maxDim: number, quality: number, mime: 'image/webp' | 'image/jpeg') => {
      const scale = Math.min(1, maxDim / Math.max(natW, natH));
      const width = Math.max(1, Math.round(natW * scale));
      const height = Math.max(1, Math.round(natH * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Image compression is not supported in this browser.');
      if (mime === 'image/jpeg') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.drawImage(img, 0, 0, width, height);
      return { dataUrl: canvas.toDataURL(mime, quality), width, height };
    };

    const attempts: Array<[number, number, 'image/webp' | 'image/jpeg']> = [
      [MAX_DIMENSION, 0.8, 'image/webp'],
      [900, 0.72, 'image/webp'],
      [780, 0.65, 'image/webp'],
      [MAX_DIMENSION, 0.8, 'image/jpeg'],
      [820, 0.72, 'image/jpeg'],
      [680, 0.62, 'image/jpeg'],
    ];

    for (const [maxDim, quality, mime] of attempts) {
      const { dataUrl, width, height } = encode(maxDim, quality, mime);
      if (!dataUrl.startsWith(`data:${mime};base64,`)) continue;
      if (dataUrl.toLowerCase().startsWith('blob:')) continue;
      const bytes = dataUrlByteSize(dataUrl);
      if (bytes > 0 && bytes <= MAX_COMPRESSED_BYTES) {
        return {
          dataUrl,
          meta: {
            type: `data URL (${mime})`,
            sizeKb: Math.max(1, Math.round(bytes / 1024)),
            width,
            height,
          },
        };
      }
    }

    throw new Error(
      'Image could not be compressed under 350 KB. Please crop or pick a simpler mockup image.'
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function readJsonSafe<T extends { error?: string }>(
  res: Response,
  endpoint: string
): Promise<{ data: T | null; parseError: boolean }> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    try {
      const text = await res.text();
      if (!text.trim()) {
        if (!res.ok) console.error('[Manage Stock] Request failed:', endpoint, 'HTTP', res.status);
        return { data: null, parseError: false };
      }
      const parsed = JSON.parse(text) as T;
      if (!res.ok) {
        console.error(
          '[Manage Stock] Request failed:',
          endpoint,
          'HTTP',
          res.status,
          parsed?.error || ''
        );
      }
      return { data: parsed, parseError: false };
    } catch {
      console.error('[Manage Stock] Non-JSON response:', endpoint, 'HTTP', res.status);
      return { data: null, parseError: true };
    }
  }
  try {
    const parsed = (await res.json()) as T;
    if (!res.ok) {
      console.error(
        '[Manage Stock] Request failed:',
        endpoint,
        'HTTP',
        res.status,
        parsed?.error || ''
      );
    }
    return { data: parsed, parseError: false };
  } catch {
    console.error('[Manage Stock] Failed to parse JSON:', endpoint, 'HTTP', res.status);
    return { data: null, parseError: true };
  }
}

function stockToDraft(stock?: Partial<Record<ShirtSize, number>>): StockDraft {
  const out: StockDraft = {};
  if (!stock) return out;
  for (const s of ALL_SHIRT_SIZES) {
    if (typeof stock[s] === 'number') {
      out[s] = String(stock[s]);
    }
  }
  return out;
}

function draftToStockPayload(
  draft: StockDraft
): Partial<Record<ShirtSize, number>> | null {
  const out: Partial<Record<ShirtSize, number>> = {};
  let hasAny = false;
  for (const s of ALL_SHIRT_SIZES) {
    const raw = (draft[s] ?? '').trim();
    if (raw === '') continue;
    const num = Number(raw);
    if (Number.isFinite(num) && num >= 0) {
      out[s] = Math.floor(num);
      hasAny = true;
    }
  }
  return hasAny ? out : null;
}

function VariantThumb({
  variant,
  alt,
}: {
  variant: ColorVariant;
  alt: string;
}) {
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
  }, [variant.image]);

  const missing = !variant.image || variant.image.toLowerCase().startsWith('blob:') || broken;

  if (missing) {
    return (
      <div
        className="flex h-16 w-14 shrink-0 flex-col items-center justify-center gap-0.5 border border-red-500/40 bg-red-500/10 px-1 text-center text-[9px] font-medium leading-tight text-red-600 dark:text-red-400"
        title="Mockup image missing or failed to load — click Replace Image"
      >
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Missing</span>
      </div>
    );
  }

  return (
    <div className="h-16 w-14 shrink-0 overflow-hidden hairline-all bg-brand-bg">
      <img
        src={variant.image}
        alt={alt}
        loading="lazy"
        decoding="async"
        onError={() => setBroken(true)}
        className="h-full w-full object-cover object-center"
      />
    </div>
  );
}

export function StockStudioModal({
  open,
  customProducts,
  onClose,
  onCatalogChanged,
}: StockStudioModalProps) {
  // Token kept strictly in React state memory (never in localStorage/sessionStorage)
  const [token, setToken] = useState<string>('');
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Active workspace tab: Add / Edit Stock vs dedicated Uploaded Stock manager
  const [activeTab, setActiveTab] = useState<AdminTab>('add');

  // Mode: new design group, add color to existing design, or edit existing variant
  const [mode, setMode] = useState<FormMode>('new-design');
  const [selectedDesignId, setSelectedDesignId] = useState('');
  const [editingTargetColor, setEditingTargetColor] = useState('');

  // Design metadata fields
  const [name, setName] = useState('');
  const [scripture, setScripture] = useState('');
  const [category, setCategory] = useState<'Typography' | 'Illustration' | 'Scripture'>('Scripture');
  const [regularPrice, setRegularPrice] = useState('150');
  const [promoPrice, setPromoPrice] = useState('100');
  const [description, setDescription] = useState('');

  // Color variant fields
  const [colorName, setColorName] = useState('Black');
  const [swatchHex, setSwatchHex] = useState('#141413');
  const [image, setImage] = useState('');
  const [imageMeta, setImageMeta] = useState<ImageUploadMeta | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [stockDraft, setStockDraft] = useState<StockDraft>({});
  const [markOutOfStock, setMarkOutOfStock] = useState(false);

  // UI feedback & inline confirmations
  const [uploadingImage, setUploadingImage] = useState(false);
  const [replacingKey, setReplacingKey] = useState('');
  const [togglingKey, setTogglingKey] = useState('');
  const [deletingKey, setDeletingKey] = useState('');
  const [confirmDeleteKey, setConfirmDeleteKey] = useState('');
  const [dragging, setDragging] = useState(false);
  const [formMsg, setFormMsg] = useState<{ kind: 'success' | 'error' | 'warn'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const mainFileInputRef = useRef<HTMLInputElement>(null);
  const replaceFileInputRef = useRef<HTMLInputElement>(null);
  const replaceTargetRef = useRef<{ productId: string; color: string } | null>(null);
  const formTopRef = useRef<HTMLFormElement>(null);

  const fetchStatus = async (currentToken: string) => {
    try {
      const res = await fetch('/api/admin/status', {
        headers: currentToken ? { Authorization: `Bearer ${currentToken}` } : {},
      });
      const { data } = await readJsonSafe<AdminStatus & { error?: string }>(
        res,
        '/api/admin/status'
      );
      if (!res.ok || !data) return;
      setStatus(data);
      if (!data.authenticated && currentToken) {
        setToken('');
      }
    } catch {
      console.error('[Manage Stock] Network error checking /api/admin/status');
    }
  };

  useEffect(() => {
    if (!open) return;
    setAuthError('');
    setFormMsg(null);
    fetchStatus(token);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, token, onClose]);

  const selectedDesign = useMemo(
    () => customProducts.find((p) => p.id === selectedDesignId) ?? null,
    [customProducts, selectedDesignId]
  );

  // Detect duplicate color name inside the selected design
  const duplicateColorVariant = useMemo(() => {
    if (mode !== 'add-color' || !selectedDesign) return null;
    const clean = colorName.trim().toLowerCase();
    if (!clean) return null;
    return (
      selectedDesign.variants.find((v) => v.color.toLowerCase() === clean) ?? null
    );
  }, [mode, selectedDesign, colorName]);

  if (!open) return null;

  const isAuthed = Boolean(token) && Boolean(status?.authenticated);
  const envMissing = status !== null && !status.envConfigured;

  const handleAuth = async (event: FormEvent) => {
    event.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const { data, parseError } = await readJsonSafe<{
        success?: boolean;
        token?: string;
        error?: string;
      }>(res, '/api/admin/login');

      if (!res.ok || !data?.token) {
        setAuthError(
          data?.error ||
            (parseError
              ? `Server returned an unexpected response (HTTP ${res.status}).`
              : `Sign-in failed (HTTP ${res.status}).`)
        );
        return;
      }

      setToken(data.token);
      setPassword('');
      setStatus({ envConfigured: true, claimed: true, authenticated: true });
    } catch {
      console.error('[Manage Stock] Network error calling /api/admin/login');
      setAuthError('Unable to reach server');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    if (token) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    setToken('');
    setStatus((prev) => (prev ? { ...prev, authenticated: false } : null));
  };

  const resetToNewDesign = () => {
    setMode('new-design');
    setSelectedDesignId('');
    setEditingTargetColor('');
    setName('');
    setScripture('');
    setCategory('Scripture');
    setRegularPrice('150');
    setPromoPrice('100');
    setDescription('');
    setColorName('Black');
    setSwatchHex('#141413');
    setImage('');
    setImageMeta(null);
    setUploadedFileName('');
    setShowUrlInput(false);
    setStockDraft({});
    setMarkOutOfStock(false);
    setFormMsg(null);
  };

  const startAddColorForDesign = (design: Product) => {
    setActiveTab('add');
    setMode('add-color');
    setSelectedDesignId(design.id);
    setEditingTargetColor('');
    setName(design.name);
    setScripture(design.scripture ?? '');
    setCategory(design.category);
    setRegularPrice(String(design.regularPrice));
    setPromoPrice(String(design.promoPrice));
    setDescription(design.description);
    setColorName('');
    setSwatchHex('#FFFFFF');
    setImage('');
    setImageMeta(null);
    setUploadedFileName('');
    setShowUrlInput(false);
    setStockDraft({});
    setMarkOutOfStock(false);
    setFormMsg(null);
    requestAnimationFrame(() => {
      formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const startEditVariant = (design: Product, variant: ColorVariant) => {
    setActiveTab('add');
    setMode('edit-variant');
    setSelectedDesignId(design.id);
    setEditingTargetColor(variant.color);
    setName(design.name);
    setScripture(design.scripture ?? '');
    setCategory(design.category);
    setRegularPrice(String(variant.regularPrice ?? design.regularPrice));
    setPromoPrice(String(variant.promoPrice ?? design.promoPrice));
    setDescription(design.description);
    setColorName(variant.color);
    setSwatchHex(variant.swatchHex);
    setImage(variant.image && !variant.image.toLowerCase().startsWith('blob:') ? variant.image : '');
    const meta = describeImage(variant.image);
    setImageMeta(variant.image ? { type: meta.type, sizeKb: meta.sizeKb, width: 0, height: 0 } : null);
    setUploadedFileName('');
    setShowUrlInput(false);
    setStockDraft(stockToDraft(variant.stock));
    setMarkOutOfStock(variant.outOfStock === true);
    setFormMsg(null);
    requestAnimationFrame(() => {
      formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleMainImageFile = async (file: File | undefined | null) => {
    if (!file) return;
    setFormMsg(null);
    setUploadingImage(true);
    try {
      const result = await compressMockupImage(file);
      setImage(result.dataUrl);
      setImageMeta(result.meta);
      setUploadedFileName(file.name);
      setShowUrlInput(false);
      console.log(
        `[Manage Stock] Prepared mockup: ${result.meta.type}, ${result.meta.sizeKb}KB (${result.meta.width}x${result.meta.height})`
      );
    } catch (err) {
      setFormMsg({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Could not convert image. Please try another file.',
      });
    } finally {
      setUploadingImage(false);
      if (mainFileInputRef.current) mainFileInputRef.current.value = '';
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    void handleMainImageFile(event.dataTransfer.files?.[0]);
  };

  /**
   * Re-fetches /api/catalog and verifies the saved product & variant actually
   * returned a persistent non-empty image (never a blob: URL).
   */
  const verifyPersistedImage = async (
    productId: string,
    targetColor: string
  ): Promise<{ ok: boolean; image: string }> => {
    const res = await fetch('/api/catalog', { cache: 'no-store' });
    if (!res.ok) return { ok: false, image: '' };
    const data = (await res.json()) as { customProducts?: Product[] };
    const found = (data.customProducts || []).find((p) => p.id === productId);
    const matchedVar = found?.variants.find(
      (v) => v.color.toLowerCase() === targetColor.toLowerCase()
    );
    const storedImg = matchedVar?.image ?? '';
    const valid = Boolean(storedImg) && !storedImg.toLowerCase().startsWith('blob:');
    return { ok: valid, image: storedImg };
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormMsg(null);

    const trimmedColor = colorName.trim();
    if (!trimmedColor) {
      setFormMsg({ kind: 'error', text: 'Please enter a color name (e.g. Black, White, Cream).' });
      return;
    }

    if (image.trim().toLowerCase().startsWith('blob:')) {
      setFormMsg({
        kind: 'error',
        text: 'Temporary blob: URLs cannot be saved. Please re-upload the mockup image.',
      });
      return;
    }

    if (!image.trim()) {
      setFormMsg({
        kind: 'error',
        text: 'Please upload a mockup image for this color before saving.',
      });
      return;
    }

    if (mode === 'add-color' && duplicateColorVariant) {
      setFormMsg({
        kind: 'warn',
        text: `${duplicateColorVariant.color} already exists for "${selectedDesign?.name}". Click "Edit / Replace ${duplicateColorVariant.color} instead".`,
      });
      return;
    }

    setSaving(true);
    try {
      const stockPayload = draftToStockPayload(stockDraft);

      if (mode === 'edit-variant' && selectedDesignId) {
        const endpoint = `/api/admin/products/${encodeURIComponent(selectedDesignId)}`;
        const res = await fetch(endpoint, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            name,
            scripture,
            category,
            description,
            targetColor: editingTargetColor,
            color: trimmedColor,
            swatchHex,
            image,
            variantRegularPrice: Number(regularPrice),
            variantPromoPrice: Number(promoPrice),
            stock: stockPayload,
            outOfStock: markOutOfStock,
          }),
        });
        const { data, parseError } = await readJsonSafe<{
          product?: Product;
          imageMeta?: { type: string; sizeKb: number };
          error?: string;
        }>(res, endpoint);
        if (!res.ok || !data?.product) {
          setFormMsg({
            kind: 'error',
            text:
              data?.error ||
              (parseError
                ? `Server returned an invalid response (HTTP ${res.status}).`
                : `Could not update variant (HTTP ${res.status}).`),
          });
          return;
        }

        const verified = await verifyPersistedImage(data.product.id, trimmedColor);
        await onCatalogChanged();
        if (!verified.ok) {
          setFormMsg({
            kind: 'error',
            text: 'Save returned OK, but the mockup image was missing when re-checked from storage. Please try again.',
          });
          return;
        }

        const info = describeImage(verified.image);
        console.log(`[Manage Stock] Saved image: ${info.type}, ${info.sizeKb}KB`);
        resetToNewDesign();
        setFormMsg({
          kind: 'success',
          text: `Saved & image uploaded — ${trimmedColor} updated (${info.sizeKb > 0 ? `${info.sizeKb}KB ` : ''}${info.type})${markOutOfStock ? ' · Marked Out of Stock' : ''}.`,
        });
        setActiveTab('manage');
        return;
      }

      if (mode === 'add-color') {
        if (!selectedDesignId) {
          setFormMsg({ kind: 'error', text: 'Please select an existing design.' });
          return;
        }
        const res = await fetch('/api/admin/products', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            existingDesignId: selectedDesignId,
            variants: [
              {
                color: trimmedColor,
                swatchHex,
                image,
                regularPrice: Number(regularPrice),
                promoPrice: Number(promoPrice),
                stock: stockPayload ?? undefined,
                outOfStock: markOutOfStock,
              },
            ],
          }),
        });
        const { data, parseError } = await readJsonSafe<{
          product?: Product;
          code?: string;
          error?: string;
        }>(res, '/api/admin/products');
        if (!res.ok || !data?.product) {
          setFormMsg({
            kind: data?.code === 'DUPLICATE_COLOR' ? 'warn' : 'error',
            text:
              data?.error ||
              (parseError
                ? `Server returned an invalid response (HTTP ${res.status}).`
                : `Could not add color (HTTP ${res.status}).`),
          });
          return;
        }

        const verified = await verifyPersistedImage(data.product.id, trimmedColor);
        await onCatalogChanged();
        if (!verified.ok) {
          setFormMsg({
            kind: 'error',
            text: 'Color saved, but the mockup image was missing when re-checked from storage. Please re-upload.',
          });
          return;
        }

        const info = describeImage(verified.image);
        console.log(`[Manage Stock] Saved image: ${info.type}, ${info.sizeKb}KB`);
        resetToNewDesign();
        setFormMsg({
          kind: 'success',
          text: `Saved & image uploaded — added ${trimmedColor} (${info.sizeKb > 0 ? `${info.sizeKb}KB ` : ''}${info.type})${markOutOfStock ? ' · Out of Stock' : ''}.`,
        });
        setActiveTab('manage');
        return;
      }

      // Create brand new design group
      const res = await fetch('/api/admin/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name,
          scripture,
          category,
          regularPrice: Number(regularPrice),
          promoPrice: Number(promoPrice),
          description,
          variants: [
            {
              color: trimmedColor,
              swatchHex,
              image,
              stock: stockPayload ?? undefined,
              outOfStock: markOutOfStock,
            },
          ],
        }),
      });
      const { data, parseError } = await readJsonSafe<{
        product?: Product;
        code?: string;
        existingDesignId?: string;
        error?: string;
      }>(res, '/api/admin/products');

      if (!res.ok || !data?.product) {
        if (data?.code === 'DUPLICATE_DESIGN' && data.existingDesignId) {
          const existing = customProducts.find((p) => p.id === data.existingDesignId);
          if (existing) {
            setFormMsg({
              kind: 'warn',
              text: data.error || 'That design already exists. Use "Add color to existing design".',
            });
            return;
          }
        }
        setFormMsg({
          kind: 'error',
          text:
            data?.error ||
            (parseError
              ? `Server returned an invalid response (HTTP ${res.status}).`
              : `Could not add design (HTTP ${res.status}).`),
        });
        return;
      }

      const verified = await verifyPersistedImage(data.product.id, trimmedColor);
      await onCatalogChanged();
      if (!verified.ok) {
        setFormMsg({
          kind: 'error',
          text: 'Design saved, but verification failed: mockup image did not return from storage.',
        });
        return;
      }

      const info = describeImage(verified.image);
      console.log(`[Manage Stock] Saved image: ${info.type}, ${info.sizeKb}KB`);
      resetToNewDesign();
      setFormMsg({
        kind: 'success',
        text: `Saved & image uploaded — "${data.product.name}" (${trimmedColor}, ${info.sizeKb > 0 ? `${info.sizeKb}KB ` : ''}${info.type})${markOutOfStock ? ' · Out of Stock' : ''}.`,
      });
      setActiveTab('manage');
    } catch {
      console.error('[Manage Stock] Network error saving product');
      setFormMsg({ kind: 'error', text: 'Unable to reach server' });
    } finally {
      setSaving(false);
    }
  };

  const triggerReplaceImage = (productId: string, color: string) => {
    replaceTargetRef.current = { productId, color };
    replaceFileInputRef.current?.click();
  };

  const handleReplaceImageFile = async (file: File | undefined | null) => {
    const target = replaceTargetRef.current;
    replaceTargetRef.current = null;
    if (!file || !target) return;

    const key = `${target.productId}::${target.color}`;
    setReplacingKey(key);
    setFormMsg(null);
    try {
      const result = await compressMockupImage(file);
      const endpoint = `/api/admin/products/${encodeURIComponent(target.productId)}`;
      const res = await fetch(endpoint, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          targetColor: target.color,
          image: result.dataUrl,
        }),
      });
      const { data } = await readJsonSafe<{ product?: Product; error?: string }>(res, endpoint);
      if (!res.ok || !data?.product) {
        setFormMsg({
          kind: 'error',
          text: data?.error || `Could not replace image (HTTP ${res.status}).`,
        });
        return;
      }

      const verified = await verifyPersistedImage(target.productId, target.color);
      await onCatalogChanged();
      if (!verified.ok) {
        setFormMsg({
          kind: 'error',
          text: 'Replace returned OK, but the new image was not returned from storage.',
        });
        return;
      }

      console.log(
        `[Manage Stock] Replaced image: ${result.meta.type}, ${result.meta.sizeKb}KB`
      );
      setFormMsg({
        kind: 'success',
        text: `Image uploaded & verified — replaced mockup for "${data.product.name}" (${target.color}, ${result.meta.sizeKb}KB).`,
      });
    } catch (err) {
      setFormMsg({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to replace mockup image.',
      });
    } finally {
      setReplacingKey('');
      if (replaceFileInputRef.current) replaceFileInputRef.current.value = '';
    }
  };

  const handleToggleVariantOutOfStock = async (
    design: Product,
    variant: ColorVariant
  ) => {
    const vKey = `${design.id}::${variant.color}`;
    const nextOutOfStock = !variant.outOfStock;
    setTogglingKey(vKey);
    setFormMsg(null);
    try {
      const endpoint = `/api/admin/products/${encodeURIComponent(design.id)}`;
      const res = await fetch(endpoint, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          targetColor: variant.color,
          outOfStock: nextOutOfStock,
        }),
      });
      const { data } = await readJsonSafe<{ product?: Product; error?: string }>(res, endpoint);
      if (!res.ok) {
        setFormMsg({
          kind: 'error',
          text: data?.error || `Could not update stock status (HTTP ${res.status}).`,
        });
        return;
      }
      await onCatalogChanged();
      setFormMsg({
        kind: 'success',
        text: nextOutOfStock
          ? `Marked "${design.name}" (${variant.color}) as Out of Stock.`
          : `Restocked "${design.name}" (${variant.color}) — now In Stock.`,
      });
    } catch {
      setFormMsg({ kind: 'error', text: 'Unable to reach server' });
    } finally {
      setTogglingKey('');
    }
  };

  const handleToggleDesignOutOfStock = async (
    design: Product,
    nextOutOfStock: boolean
  ) => {
    const dKey = `design::${design.id}`;
    setTogglingKey(dKey);
    setFormMsg(null);
    try {
      const endpoint = `/api/admin/products/${encodeURIComponent(design.id)}`;
      const res = await fetch(endpoint, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          outOfStock: nextOutOfStock,
        }),
      });
      const { data } = await readJsonSafe<{ product?: Product; error?: string }>(res, endpoint);
      if (!res.ok) {
        setFormMsg({
          kind: 'error',
          text: data?.error || `Could not update design stock status (HTTP ${res.status}).`,
        });
        return;
      }
      await onCatalogChanged();
      setFormMsg({
        kind: 'success',
        text: nextOutOfStock
          ? `Marked all colors of "${design.name}" as Out of Stock.`
          : `Restocked all colors of "${design.name}" — now In Stock.`,
      });
    } catch {
      setFormMsg({ kind: 'error', text: 'Unable to reach server' });
    } finally {
      setTogglingKey('');
    }
  };

  const handleDeleteVariant = async (design: Product, color: string) => {
    const key = `var::${design.id}::${color}`;
    setDeletingKey(key);
    setFormMsg(null);
    try {
      const endpoint = `/api/admin/products/${encodeURIComponent(design.id)}?color=${encodeURIComponent(color)}`;
      const res = await fetch(endpoint, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const { data } = await readJsonSafe<{ error?: string }>(res, endpoint);
      if (!res.ok) {
        setFormMsg({
          kind: 'error',
          text: data?.error || `Could not delete ${color} (HTTP ${res.status}).`,
        });
        return;
      }
      setConfirmDeleteKey('');
      await onCatalogChanged();
      setFormMsg({
        kind: 'success',
        text: `Deleted ${color} from "${design.name}".`,
      });
    } catch {
      setFormMsg({ kind: 'error', text: 'Unable to reach server' });
    } finally {
      setDeletingKey('');
    }
  };

  const handleDeleteDesign = async (design: Product) => {
    const key = `design::${design.id}`;
    setDeletingKey(key);
    setFormMsg(null);
    try {
      const endpoint = `/api/admin/products/${encodeURIComponent(design.id)}`;
      const res = await fetch(endpoint, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const { data } = await readJsonSafe<{ error?: string }>(res, endpoint);
      if (!res.ok) {
        setFormMsg({
          kind: 'error',
          text: data?.error || `Could not delete design (HTTP ${res.status}).`,
        });
        return;
      }
      setConfirmDeleteKey('');
      if (selectedDesignId === design.id) resetToNewDesign();
      await onCatalogChanged();
      setFormMsg({ kind: 'success', text: `Deleted "${design.name}" from stock.` });
    } catch {
      setFormMsg({ kind: 'error', text: 'Unable to reach server' });
    } finally {
      setDeletingKey('');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="stock-studio-title"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="animate-modal-reveal flex max-h-[92svh] w-full max-w-3xl flex-col overflow-hidden bg-brand-bg text-brand-primary"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between hairline-b px-6 py-5">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-brand-secondary">
              <Lock className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
              <span>{BRAND_CONFIG.name}</span>
            </p>
            <h2
              id="stock-studio-title"
              className="mt-1 font-display text-2xl font-normal text-brand-primary"
            >
              Manage Stock
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {isAuthed && (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex h-9 items-center gap-1.5 hairline-all px-3 text-[11px] font-medium text-brand-primary hover:border-brand-primary"
              >
                <LogOut className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close stock studio"
              className="inline-flex h-10 w-10 items-center justify-center text-brand-primary hover:opacity-65"
            >
              <X className="h-5 w-5 stroke-[1.5]" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Hidden quick replace-image picker */}
        <input
          ref={replaceFileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => void handleReplaceImageFile(e.target.files?.[0])}
          className="sr-only"
          aria-label="Replace mockup image"
        />

        <div className="flex-1 overflow-y-auto px-6 py-6">
          {!isAuthed ? (
            <form onSubmit={handleAuth} className="mx-auto flex max-w-sm flex-col gap-4 py-6">
              <h3 className="font-display text-xl font-normal text-brand-primary">
                Admin sign-in
              </h3>
              <p className="text-[13px] leading-relaxed text-brand-secondary">
                Enter your admin password to add designs, group color variants, replace mockup images, and manage stock. Sessions stay in memory only.
              </p>

              {envMissing && (
                <p
                  role="alert"
                  className="hairline-all bg-brand-surface px-3.5 py-2.5 text-[12px] text-brand-primary"
                >
                  ADMIN_PASSWORD is not set on server. Add it in your hosting environment variables and redeploy.
                </p>
              )}

              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="h-11 w-full hairline-all bg-brand-surface px-3.5 text-[14px] text-brand-primary"
              />

              {authError && (
                <p role="alert" className="text-[12px] text-brand-primary">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="inline-flex h-11 items-center justify-center bg-brand-btn px-5 text-[12px] font-medium tracking-[0.06em] text-brand-btn-text disabled:opacity-50"
              >
                {authLoading ? 'Please wait...' : 'Unlock Studio'}
              </button>
            </form>
          ) : (
            <div className="flex flex-col gap-6">
              {/* Workspace switcher: Add / Edit Stock, Uploaded Stock, and Live Report */}
              <div className="grid grid-cols-3 hairline-all bg-brand-surface p-1 text-[11.5px] font-medium">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('add');
                    setConfirmDeleteKey('');
                  }}
                  className={`inline-flex h-10 items-center justify-center gap-1 px-1 transition-colors ${
                    activeTab === 'add'
                      ? 'bg-brand-btn text-brand-btn-text'
                      : 'text-brand-secondary hover:text-brand-primary'
                  }`}
                >
                  <Plus className="h-3.5 w-3.5 shrink-0 stroke-[1.75]" aria-hidden="true" />
                  <span className="truncate">{mode === 'edit-variant' ? 'Edit Stock' : 'Add Stock'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('manage');
                    setConfirmDeleteKey('');
                  }}
                  className={`inline-flex h-10 items-center justify-center gap-1 px-1 transition-colors ${
                    activeTab === 'manage'
                      ? 'bg-brand-btn text-brand-btn-text'
                      : 'text-brand-secondary hover:text-brand-primary'
                  }`}
                >
                  <PackageCheck className="h-3.5 w-3.5 shrink-0 stroke-[1.75]" aria-hidden="true" />
                  <span className="truncate">Stock ({customProducts.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('report');
                    setConfirmDeleteKey('');
                  }}
                  className={`inline-flex h-10 items-center justify-center gap-1 px-1 transition-colors ${
                    activeTab === 'report'
                      ? 'bg-brand-btn text-brand-btn-text'
                      : 'text-brand-secondary hover:text-brand-primary'
                  }`}
                >
                  <BarChart3 className="h-3.5 w-3.5 shrink-0 stroke-[1.75]" aria-hidden="true" />
                  <span className="truncate">Live Report</span>
                </button>
              </div>

              {activeTab !== 'report' && formMsg && (
                <p
                  role={formMsg.kind === 'error' ? 'alert' : 'status'}
                  className={`flex items-start gap-2 hairline-all px-3.5 py-2.5 text-[12px] font-medium ${
                    formMsg.kind === 'error'
                      ? 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
                      : formMsg.kind === 'warn'
                        ? 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                        : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                  }`}
                >
                  {formMsg.kind === 'success' && (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{formMsg.text}</span>
                </p>
              )}

              {activeTab === 'add' && (
              <form ref={formTopRef} onSubmit={handleSubmit} className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-display text-xl font-normal text-brand-primary">
                    {mode === 'edit-variant'
                      ? `Edit ${editingTargetColor} · ${name}`
                      : mode === 'add-color'
                        ? 'Add Color to Existing Design'
                        : 'Add New Design'}
                  </h3>

                  {mode === 'edit-variant' ? (
                    <button
                      type="button"
                      onClick={resetToNewDesign}
                      className="text-[12px] font-medium text-brand-secondary underline underline-offset-4 hover:text-brand-primary"
                    >
                      Cancel edit
                    </button>
                  ) : (
                    <div className="grid grid-cols-2 hairline-all bg-brand-surface p-0.5 text-[11.5px] font-medium">
                      <button
                        type="button"
                        onClick={resetToNewDesign}
                        className={`px-3 py-1.5 transition-colors ${
                          mode === 'new-design'
                            ? 'bg-brand-btn text-brand-btn-text'
                            : 'text-brand-secondary hover:text-brand-primary'
                        }`}
                      >
                        New design
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('add-color');
                          setFormMsg(null);
                          if (!selectedDesignId && customProducts[0]) {
                            startAddColorForDesign(customProducts[0]);
                          }
                        }}
                        disabled={customProducts.length === 0}
                        className={`px-3 py-1.5 transition-colors disabled:opacity-40 ${
                          mode === 'add-color'
                            ? 'bg-brand-btn text-brand-btn-text'
                            : 'text-brand-secondary hover:text-brand-primary'
                        }`}
                      >
                        Add color to existing
                      </button>
                    </div>
                  )}
                </div>

                {/* Existing design selector when adding a color */}
                {mode === 'add-color' && (
                  <div>
                    <label
                      htmlFor="stock-existing-design"
                      className="mb-1 block text-[12px] font-medium"
                    >
                      Select Existing Design
                    </label>
                    <select
                      id="stock-existing-design"
                      required
                      value={selectedDesignId}
                      onChange={(e) => {
                        const found = customProducts.find((p) => p.id === e.target.value);
                        if (found) startAddColorForDesign(found);
                      }}
                      className="h-10 w-full hairline-all bg-brand-surface px-3 text-[13px] text-brand-primary"
                    >
                      <option value="">Choose a design...</option>
                      {customProducts.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.variants.map((v) => v.color).join(', ')})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Design metadata (new design & edit mode) */}
                {mode !== 'add-color' && (
                  <>
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <div>
                        <label htmlFor="stock-name" className="mb-1 block text-[12px] font-medium">
                          Design Name
                        </label>
                        <input
                          id="stock-name"
                          type="text"
                          required
                          maxLength={70}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="e.g. HE FIRST LOVED US"
                          className="h-10 w-full hairline-all bg-brand-surface px-3 text-[13px] text-brand-primary"
                        />
                      </div>
                      <div>
                        <label htmlFor="stock-scripture" className="mb-1 block text-[12px] font-medium">
                          Scripture (optional)
                        </label>
                        <input
                          id="stock-scripture"
                          type="text"
                          maxLength={40}
                          value={scripture}
                          onChange={(e) => setScripture(e.target.value)}
                          placeholder="e.g. 1 John 4:19"
                          className="h-10 w-full hairline-all bg-brand-surface px-3 text-[13px] text-brand-primary"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                      <div>
                        <label htmlFor="stock-regular" className="mb-1 block text-[12px] font-medium">
                          Regular Price ({BRAND_CONFIG.currencySymbol})
                        </label>
                        <input
                          id="stock-regular"
                          type="number"
                          min={1}
                          max={50000}
                          required
                          value={regularPrice}
                          onChange={(e) => setRegularPrice(e.target.value)}
                          className="h-10 w-full hairline-all bg-brand-surface px-3 tabular-nums text-[13px] text-brand-primary"
                        />
                      </div>
                      <div>
                        <label htmlFor="stock-promo" className="mb-1 block text-[12px] font-medium">
                          Promo Price ({BRAND_CONFIG.currencySymbol})
                        </label>
                        <input
                          id="stock-promo"
                          type="number"
                          min={1}
                          max={50000}
                          required
                          value={promoPrice}
                          onChange={(e) => setPromoPrice(e.target.value)}
                          className="h-10 w-full hairline-all bg-brand-surface px-3 tabular-nums text-[13px] text-brand-primary"
                        />
                      </div>
                      <div>
                        <label htmlFor="stock-category" className="mb-1 block text-[12px] font-medium">
                          Category
                        </label>
                        <select
                          id="stock-category"
                          value={category}
                          onChange={(e) =>
                            setCategory(
                              e.target.value as 'Typography' | 'Illustration' | 'Scripture'
                            )
                          }
                          className="h-10 w-full hairline-all bg-brand-surface px-3 text-[13px] text-brand-primary"
                        >
                          <option value="Typography">Typography</option>
                          <option value="Illustration">Illustration</option>
                          <option value="Scripture">Scripture</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="stock-desc" className="mb-1 block text-[12px] font-medium">
                        Short Description
                      </label>
                      <textarea
                        id="stock-desc"
                        rows={2}
                        maxLength={260}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Describe the artwork, print finish, and fit..."
                        className="w-full hairline-all bg-brand-surface p-3 text-[13px] text-brand-primary"
                      />
                    </div>
                  </>
                )}

                {/* Color variant fields */}
                <div className="hairline-all bg-brand-surface/50 p-4 flex flex-col gap-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <label htmlFor="variant-color" className="mb-1 block text-[12px] font-medium">
                        Color Name
                      </label>
                      <input
                        id="variant-color"
                        type="text"
                        required
                        maxLength={30}
                        value={colorName}
                        onChange={(e) => setColorName(e.target.value)}
                        placeholder="e.g. Black, White, Cream"
                        className="h-10 w-full hairline-all bg-brand-surface px-3 text-[13px] text-brand-primary"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="variant-hex" className="mb-1 block text-[12px] font-medium">
                        Swatch
                      </label>
                      <input
                        id="variant-hex"
                        type="color"
                        value={swatchHex}
                        onChange={(e) => setSwatchHex(e.target.value)}
                        aria-label="Pick color swatch hex"
                        className="h-10 w-full cursor-pointer hairline-all bg-brand-surface p-0.5"
                      />
                    </div>
                    {mode === 'add-color' && (
                      <>
                        <div className="sm:col-span-2">
                          <label htmlFor="variant-reg" className="mb-1 block text-[12px] font-medium">
                            Reg ({BRAND_CONFIG.currencySymbol})
                          </label>
                          <input
                            id="variant-reg"
                            type="number"
                            min={1}
                            max={50000}
                            value={regularPrice}
                            onChange={(e) => setRegularPrice(e.target.value)}
                            className="h-10 w-full hairline-all bg-brand-surface px-2.5 tabular-nums text-[13px] text-brand-primary"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <label htmlFor="variant-promo" className="mb-1 block text-[12px] font-medium">
                            Promo ({BRAND_CONFIG.currencySymbol})
                          </label>
                          <input
                            id="variant-promo"
                            type="number"
                            min={1}
                            max={50000}
                            value={promoPrice}
                            onChange={(e) => setPromoPrice(e.target.value)}
                            className="h-10 w-full hairline-all bg-brand-surface px-2.5 tabular-nums text-[13px] text-brand-primary"
                          />
                        </div>
                      </>
                    )}
                  </div>

                  {/* Duplicate color warning */}
                  {duplicateColorVariant && selectedDesign && (
                    <div
                      role="alert"
                      className="flex flex-wrap items-center justify-between gap-2 border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[12px] text-brand-primary"
                    >
                      <span>
                        <strong>{duplicateColorVariant.color}</strong> already exists for "{selectedDesign.name}".
                      </span>
                      <button
                        type="button"
                        onClick={() => startEditVariant(selectedDesign, duplicateColorVariant)}
                        className="font-medium underline underline-offset-4"
                      >
                        Edit / Replace {duplicateColorVariant.color} instead
                      </button>
                    </div>
                  )}

                  {/* Mockup image upload + live preview of converted WebP data URL */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="text-[12px] font-medium text-brand-primary">
                        Mockup Image for {colorName || 'this color'} (required)
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowUrlInput((prev) => !prev)}
                        className="text-[11px] font-medium text-brand-secondary underline underline-offset-4 hover:text-brand-primary"
                      >
                        {showUrlInput ? 'Hide URL input' : 'Or paste HTTPS URL'}
                      </button>
                    </div>

                    <input
                      ref={mainFileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handleMainImageFile(e.target.files?.[0])}
                      className="sr-only"
                      aria-label="Upload T-shirt mockup image"
                    />

                    {image ? (
                      <div className="flex flex-col gap-3 border border-emerald-500/50 bg-emerald-500/5 p-3 sm:flex-row sm:items-center sm:gap-4">
                        <div className="h-24 w-24 shrink-0 overflow-hidden hairline-all bg-brand-bg">
                          <img
                            src={image}
                            alt={`Preview of ${colorName || 'shirt'} mockup`}
                            className="h-full w-full object-cover object-center"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="inline-flex items-center gap-1.5 bg-emerald-600 px-2 py-0.5 text-[11px] font-medium text-white">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Image uploaded</span>
                          </div>
                          {uploadedFileName && (
                            <p className="mt-1 truncate text-[12px] font-medium text-brand-primary">
                              {uploadedFileName}
                            </p>
                          )}
                          <p className="mt-0.5 truncate text-[11px] text-brand-secondary">
                            {imageMeta
                              ? `${imageMeta.type}${imageMeta.sizeKb > 0 ? ` · ${imageMeta.sizeKb} KB` : ''}${
                                  imageMeta.width > 0 ? ` · ${imageMeta.width}×${imageMeta.height}px` : ''
                                }`
                              : describeImage(image).type}
                          </p>
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => mainFileInputRef.current?.click()}
                              className="inline-flex h-8 items-center gap-1.5 hairline-all bg-brand-bg px-2.5 text-[11px] font-medium text-brand-primary hover:border-brand-primary"
                            >
                              <RefreshCw className="h-3 w-3 stroke-[1.5]" aria-hidden="true" />
                              <span>Change Image</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setImage('');
                                setImageMeta(null);
                                setUploadedFileName('');
                              }}
                              className="inline-flex h-8 items-center gap-1 hairline-all bg-brand-bg px-2.5 text-[11px] font-medium text-brand-secondary hover:text-brand-primary"
                            >
                              <X className="h-3 w-3 stroke-[1.5]" aria-hidden="true" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragging(true);
                        }}
                        onDragLeave={() => setDragging(false)}
                        onDrop={handleDrop}
                        onClick={() => mainFileInputRef.current?.click()}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            mainFileInputRef.current?.click();
                          }
                        }}
                        className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 border border-dashed px-4 py-6 text-center transition-colors ${
                          dragging
                            ? 'border-[var(--brand-primary)] bg-brand-surface'
                            : 'border-[var(--brand-primary)]/35 bg-brand-surface hover:border-[var(--brand-primary)]/70'
                        }`}
                      >
                        {uploadingImage ? (
                          <RefreshCw className="h-5 w-5 animate-spin stroke-[1.5] text-brand-primary" aria-hidden="true" />
                        ) : (
                          <ImagePlus className="h-5 w-5 stroke-[1.4] text-brand-secondary" aria-hidden="true" />
                        )}
                        <p className="text-[12.5px] font-medium text-brand-primary">
                          {uploadingImage
                            ? 'Uploading & compressing to WebP...'
                            : 'Tap to upload mockup or drag & drop'}
                        </p>
                        <p className="text-[11px] text-brand-secondary">
                          JPG, PNG, WebP · Auto-resized to 1000px max & compressed under 350 KB
                        </p>
                      </div>
                    )}

                    {showUrlInput && (
                      <input
                        type="text"
                        maxLength={400}
                        value={image.startsWith('data:') ? '' : image}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val.trim().toLowerCase().startsWith('blob:')) {
                            setFormMsg({
                              kind: 'error',
                              text: 'blob: URLs are not allowed. Please upload the image file instead.',
                            });
                            return;
                          }
                          setImage(val);
                          setImageMeta(null);
                        }}
                        placeholder="https://... or /assets/optimized/..."
                        className="mt-2 h-10 w-full hairline-all bg-brand-surface px-3 text-[13px] text-brand-primary"
                      />
                    )}
                  </div>

                  {/* Explicit Out of Stock toggle option */}
                  <div className="hairline-t pt-3">
                    <label
                      htmlFor="variant-out-of-stock"
                      className={`flex cursor-pointer items-center justify-between gap-3 hairline-all px-3.5 py-2.5 transition-colors ${
                        markOutOfStock
                          ? 'border-red-500/50 bg-red-500/10'
                          : 'bg-brand-bg/60 hover:border-brand-primary/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-medium text-brand-primary">
                          Availability: {markOutOfStock ? 'Out of Stock' : 'In Stock'}
                        </p>
                        <p className="text-[11px] text-brand-secondary">
                          Toggle on to show this color as Out of Stock to customers while keeping its sizes saved.
                        </p>
                      </div>
                      <input
                        id="variant-out-of-stock"
                        type="checkbox"
                        checked={markOutOfStock}
                        onChange={(e) => setMarkOutOfStock(e.target.checked)}
                        className="h-4 w-4 shrink-0 accent-red-600"
                      />
                    </label>
                  </div>

                  {/* Per-size stock editor */}
                  <div>
                    <div className="mb-1.5 flex items-baseline justify-between gap-2">
                      <span className="text-[12px] font-medium text-brand-primary">
                        Stock per Size (leave blank = unlimited, 0 = out of stock)
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                      {ALL_SHIRT_SIZES.map((sz) => (
                        <div key={sz}>
                          <label
                            htmlFor={`stock-sz-${sz}`}
                            className="mb-0.5 block text-center text-[10.5px] font-medium text-brand-secondary"
                          >
                            {sz === '2XL' ? 'XXL' : sz}
                          </label>
                          <input
                            id={`stock-sz-${sz}`}
                            type="number"
                            min={0}
                            max={9999}
                            placeholder="∞"
                            value={stockDraft[sz] ?? ''}
                            onChange={(e) =>
                              setStockDraft((prev) => ({
                                ...prev,
                                [sz]: e.target.value,
                              }))
                            }
                            className="h-9 w-full hairline-all bg-brand-surface text-center tabular-nums text-[12px] text-brand-primary"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={saving || uploadingImage || Boolean(duplicateColorVariant)}
                  className="inline-flex h-11 items-center justify-center bg-brand-btn px-6 text-[12px] font-medium tracking-[0.06em] text-brand-btn-text disabled:opacity-50"
                >
                  {uploadingImage
                    ? 'Uploading & compressing image...'
                    : saving
                      ? 'Saving & verifying...'
                      : mode === 'edit-variant'
                        ? `Save Changes to ${colorName || 'Variant'}`
                        : mode === 'add-color'
                          ? `Add ${colorName || 'Color'} to Design`
                          : 'Save Design to Stock'}
                </button>
              </form>
              )}

              {/* Dedicated Uploaded Stock management space */}
              {activeTab === 'manage' && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-xl font-normal text-brand-primary">
                      Uploaded Stock ({customProducts.length})
                    </h3>
                    <p className="mt-0.5 text-[12px] text-brand-secondary">
                      Mark any color or design Out of Stock, confirm uploaded mockups, replace images, or delete stock from the store.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      resetToNewDesign();
                      setActiveTab('add');
                    }}
                    className="inline-flex h-9 items-center gap-1.5 bg-brand-btn px-3.5 text-[11.5px] font-medium text-brand-btn-text"
                  >
                    <Plus className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
                    <span>Add Stock</span>
                  </button>
                </div>

                {customProducts.length === 0 ? (
                  <div className="mt-4 flex flex-col items-center justify-center gap-3 hairline-all bg-brand-surface px-6 py-10 text-center">
                    <PackageCheck className="h-6 w-6 stroke-[1.4] text-brand-secondary" aria-hidden="true" />
                    <p className="text-[13px] font-medium text-brand-primary">
                      No uploaded stock yet
                    </p>
                    <p className="max-w-xs text-[12px] text-brand-secondary">
                      Designs you upload in Add New Stock will appear here so you can mark them Out of Stock or delete them anytime.
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 flex flex-col gap-4">
                    {customProducts.map((design) => {
                      const allOutOfStock = design.variants.every(
                        (v) => !isVariantInStock(design, v)
                      );
                      const designKey = `design::${design.id}`;
                      const isConfirmingDesignDelete = confirmDeleteKey === designKey;
                      const isDeletingDesign = deletingKey === designKey;
                      const isTogglingDesign = togglingKey === designKey;

                      return (
                        <div
                          key={design.id}
                          className="hairline-all bg-brand-surface p-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3 hairline-b pb-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-display text-[19px] leading-tight text-brand-primary">
                                  {design.name}
                                </p>
                                {allOutOfStock && (
                                  <span className="bg-red-600/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-red-700 dark:text-red-300">
                                    Out of Stock
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 tabular-nums text-[12px] text-brand-secondary">
                                Base: {formatPrice(design.promoPrice)} (was {formatPrice(design.regularPrice)}) ·{' '}
                                {design.variants.length}{' '}
                                {design.variants.length === 1 ? 'color' : 'colors'}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {design.variants.length > 1 && (
                                <button
                                  type="button"
                                  disabled={isTogglingDesign}
                                  onClick={() =>
                                    void handleToggleDesignOutOfStock(design, !allOutOfStock)
                                  }
                                  className={`inline-flex h-8 items-center gap-1 hairline-all px-2.5 text-[11px] font-medium disabled:opacity-50 ${
                                    allOutOfStock
                                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                                      : 'bg-brand-bg text-brand-primary hover:border-brand-primary'
                                  }`}
                                >
                                  <Ban className="h-3 w-3 stroke-[1.6]" aria-hidden="true" />
                                  <span>
                                    {isTogglingDesign
                                      ? 'Updating...'
                                      : allOutOfStock
                                        ? 'Restock All'
                                        : 'All Out of Stock'}
                                  </span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => startAddColorForDesign(design)}
                                className="inline-flex h-8 items-center gap-1 hairline-all bg-brand-bg px-2.5 text-[11px] font-medium text-brand-primary hover:border-brand-primary"
                              >
                                <Plus className="h-3 w-3 stroke-[1.75]" aria-hidden="true" />
                                <span>Add Color</span>
                              </button>
                              {isConfirmingDesignDelete ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={isDeletingDesign}
                                    onClick={() => void handleDeleteDesign(design)}
                                    className="inline-flex h-8 items-center gap-1 bg-red-600 px-2.5 text-[11px] font-medium text-white disabled:opacity-50"
                                  >
                                    <span>{isDeletingDesign ? 'Deleting...' : 'Confirm Delete'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey('')}
                                    className="inline-flex h-8 items-center hairline-all bg-brand-bg px-2 text-[11px] text-brand-secondary hover:text-brand-primary"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(designKey)}
                                  aria-label={`Delete entire design ${design.name}`}
                                  className="inline-flex h-8 items-center gap-1 border border-red-500/35 bg-red-500/10 px-2.5 text-[11px] font-medium text-red-700 hover:bg-red-500/20 dark:text-red-300"
                                >
                                  <Trash2 className="h-3 w-3 stroke-[1.6]" aria-hidden="true" />
                                  <span>Delete Design</span>
                                </button>
                              )}
                            </div>
                          </div>

                          <ul className="mt-3 flex flex-col gap-2.5">
                            {design.variants.map((v) => {
                              const totalStock = getVariantTotalStock(v);
                              const vKey = `${design.id}::${v.color}`;
                              const deleteVarKey = `var::${design.id}::${v.color}`;
                              const isReplacing = replacingKey === vKey;
                              const isToggling = togglingKey === vKey;
                              const isConfirmingVarDelete = confirmDeleteKey === deleteVarKey;
                              const isDeletingVar = deletingKey === deleteVarKey;
                              const vPrice = v.promoPrice ?? design.promoPrice;
                              const missingImg =
                                !v.image || v.image.toLowerCase().startsWith('blob:');
                              const imgInfo = describeImage(v.image);
                              const isAvailable = isVariantInStock(design, v);
                              const stockSummary = v.outOfStock
                                ? 'Marked Out of Stock'
                                : totalStock === null
                                  ? 'In stock (unlimited)'
                                  : totalStock === 0
                                    ? 'Out of Stock (qty 0)'
                                    : `${totalStock} in stock`;

                              return (
                                <li
                                  key={v.color}
                                  className={`flex flex-col gap-3 p-3 hairline-all ${
                                    !isAvailable ? 'bg-red-500/[0.04]' : 'bg-brand-bg/60'
                                  }`}
                                >
                                  <div className="flex items-start gap-3">
                                    <VariantThumb
                                      variant={v}
                                      alt={`${design.name} in ${v.color}`}
                                    />
                                    <div className="min-w-0 flex-1">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span
                                          className="h-3 w-3 shrink-0 rounded-full border border-black/20"
                                          style={{ backgroundColor: v.swatchHex }}
                                        />
                                        <span className="text-[13.5px] font-medium text-brand-primary">
                                          {v.color}
                                        </span>
                                        <span className="tabular-nums text-[12px] text-brand-secondary">
                                          {formatPrice(vPrice)}
                                        </span>
                                        {missingImg ? (
                                          <span className="inline-flex items-center gap-1 bg-red-600/15 px-1.5 py-0.5 text-[10px] font-medium text-red-700 dark:text-red-300">
                                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                                            <span>No image</span>
                                          </span>
                                        ) : (
                                          <span className="inline-flex items-center gap-1 bg-emerald-600/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800 dark:text-emerald-300">
                                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                            <span>
                                              Image uploaded
                                              {imgInfo.sizeKb > 0 ? ` · ${imgInfo.sizeKb} KB` : ''}
                                            </span>
                                          </span>
                                        )}
                                        <span
                                          className={`px-1.5 py-0.5 text-[10px] font-medium ${
                                            isAvailable
                                              ? 'bg-brand-surface text-brand-primary hairline-all'
                                              : 'bg-red-600 text-white'
                                          }`}
                                        >
                                          {isAvailable ? 'In Stock' : 'Out of Stock'}
                                        </span>
                                      </div>

                                      <p className="mt-1 text-[11px] text-brand-secondary">
                                        {stockSummary}
                                        {v.stock && (
                                          <>
                                            {' · '}
                                            {Object.entries(v.stock)
                                              .map(([sz, qty]) => `${sz === '2XL' ? 'XXL' : sz}:${qty}`)
                                              .join(' ')}
                                          </>
                                        )}
                                      </p>
                                      {missingImg && (
                                        <p className="mt-0.5 text-[11px] font-medium text-red-600 dark:text-red-400">
                                          Image missing — tap Replace Image to upload mockup
                                        </p>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5 hairline-t pt-2.5">
                                    <button
                                      type="button"
                                      disabled={isToggling}
                                      onClick={() => void handleToggleVariantOutOfStock(design, v)}
                                      className={`inline-flex h-8 items-center gap-1 px-2.5 text-[11px] font-medium disabled:opacity-50 ${
                                        v.outOfStock
                                          ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-800 hover:bg-emerald-500/25 dark:text-emerald-300'
                                          : 'border border-amber-500/40 bg-amber-500/15 text-amber-900 hover:bg-amber-500/25 dark:text-amber-200'
                                      }`}
                                    >
                                      {v.outOfStock ? (
                                        <CheckCircle2 className="h-3 w-3 stroke-[1.7]" aria-hidden="true" />
                                      ) : (
                                        <Ban className="h-3 w-3 stroke-[1.7]" aria-hidden="true" />
                                      )}
                                      <span>
                                        {isToggling
                                          ? 'Saving...'
                                          : v.outOfStock
                                            ? 'Mark In Stock'
                                            : 'Mark Out of Stock'}
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isReplacing}
                                      onClick={() => triggerReplaceImage(design.id, v.color)}
                                      className="inline-flex h-8 items-center gap-1 hairline-all bg-brand-surface px-2.5 text-[11px] font-medium text-brand-primary hover:border-brand-primary disabled:opacity-50"
                                    >
                                      <RefreshCw
                                        className={`h-3 w-3 stroke-[1.5] ${
                                          isReplacing ? 'animate-spin' : ''
                                        }`}
                                        aria-hidden="true"
                                      />
                                      <span>{isReplacing ? 'Uploading...' : 'Replace Image'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => startEditVariant(design, v)}
                                      className="inline-flex h-8 items-center gap-1 hairline-all bg-brand-surface px-2.5 text-[11px] font-medium text-brand-primary hover:border-brand-primary"
                                    >
                                      <Pencil className="h-3 w-3 stroke-[1.5]" aria-hidden="true" />
                                      <span>Edit</span>
                                    </button>

                                    {isConfirmingVarDelete ? (
                                      <div className="ml-auto flex items-center gap-1">
                                        <button
                                          type="button"
                                          disabled={isDeletingVar}
                                          onClick={() => void handleDeleteVariant(design, v.color)}
                                          className="inline-flex h-8 items-center bg-red-600 px-2.5 text-[11px] font-medium text-white disabled:opacity-50"
                                        >
                                          {isDeletingVar ? 'Deleting...' : 'Confirm Delete'}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteKey('')}
                                          className="inline-flex h-8 items-center hairline-all bg-brand-surface px-2 text-[11px] text-brand-secondary hover:text-brand-primary"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteKey(deleteVarKey)}
                                        aria-label={`Delete ${v.color} from ${design.name}`}
                                        className="ml-auto inline-flex h-8 items-center gap-1 border border-red-500/35 bg-red-500/10 px-2.5 text-[11px] font-medium text-red-700 hover:bg-red-500/20 dark:text-red-300"
                                      >
                                        <Trash2 className="h-3 w-3 stroke-[1.6]" aria-hidden="true" />
                                        <span>Delete</span>
                                      </button>
                                    )}
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              )}

              {activeTab === 'report' && <AdminReportPanel token={token} />}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
