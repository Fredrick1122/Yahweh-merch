import { useEffect, useState, type FormEvent } from 'react';
import { Lock, LogOut, Plus, Trash2, X } from 'lucide-react';
import {
  BRAND_CONFIG,
  formatPrice,
  type Product,
} from '../data/catalog';

interface StockStudioModalProps {
  open: boolean;
  customProducts: Product[];
  onClose: () => void;
  onCatalogChanged: () => void;
}

interface ColorDraft {
  color: string;
  swatchHex: string;
}

interface AdminStatus {
  envConfigured: boolean;
  claimed: boolean;
  authenticated: boolean;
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

  // New design draft state
  const [name, setName] = useState('');
  const [scripture, setScripture] = useState('');
  const [category, setCategory] = useState<'Typography' | 'Illustration' | 'Scripture'>('Typography');
  const [regularPrice, setRegularPrice] = useState('150');
  const [promoPrice, setPromoPrice] = useState('100');
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState('');
  const [colors, setColors] = useState<ColorDraft[]>([
    { color: 'Black', swatchHex: '#141413' },
  ]);
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#4E3324');
  const [formMsg, setFormMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchStatus = async (currentToken: string) => {
    try {
      const res = await fetch('/api/admin/status', {
        headers: currentToken ? { Authorization: `Bearer ${currentToken}` } : {},
      });
      if (!res.ok) return;
      const data = (await res.json()) as AdminStatus;
      setStatus(data);
      if (!data.authenticated && currentToken) {
        setToken('');
      }
    } catch {
      // Ignore quietly
    }
  };

  useEffect(() => {
    if (!open) return;
    setAuthError('');
    setFormMsg('');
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

  if (!open) return null;

  const isAuthed = Boolean(token) && Boolean(status?.authenticated);
  const needsSetup = status ? !status.claimed && !status.envConfigured : false;

  const handleAuth = async (event: FormEvent) => {
    event.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const endpoint = needsSetup ? '/api/admin/setup' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Authentication failed.');
        return;
      }
      setToken(data.token);
      setPassword('');
      setStatus({ envConfigured: Boolean(status?.envConfigured), claimed: true, authenticated: true });
    } catch {
      setAuthError('Unable to reach server.');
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

  const addColor = () => {
    const clean = newColorName.trim();
    if (!clean) return;
    if (colors.some((c) => c.color.toLowerCase() === clean.toLowerCase())) return;
    setColors((prev) => [...prev, { color: clean, swatchHex: newColorHex }]);
    setNewColorName('');
  };

  const handleCreateProduct = async (event: FormEvent) => {
    event.preventDefault();
    setFormMsg('');
    if (colors.length === 0) {
      setFormMsg('Add at least one shirt color.');
      return;
    }

    setSaving(true);
    try {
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
          imageUrl,
          variants: colors,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormMsg(data.error || 'Could not add design.');
        return;
      }
      setName('');
      setScripture('');
      setDescription('');
      setImageUrl('');
      setColors([{ color: 'Black', swatchHex: '#141413' }]);
      setFormMsg('Design added to live stock.');
      onCatalogChanged();
    } catch {
      setFormMsg('Unable to save design.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/products/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        onCatalogChanged();
      }
    } catch {
      // Ignore quietly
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
        className="animate-modal-reveal flex max-h-[92svh] w-full max-w-2xl flex-col overflow-hidden bg-brand-bg text-brand-primary"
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

        <div className="flex-1 overflow-y-auto px-6 py-6">
          {!isAuthed ? (
            <form onSubmit={handleAuth} className="mx-auto flex max-w-sm flex-col gap-4 py-6">
              <h3 className="font-display text-xl font-normal text-brand-primary">
                {needsSetup ? 'Set your admin password' : 'Admin sign-in'}
              </h3>
              <p className="text-[13px] leading-relaxed text-brand-secondary">
                {needsSetup
                  ? 'First-time setup: choose a password (at least 8 characters) to lock your stock management studio. You can also override it with ADMIN_PASSCODE in server secrets.'
                  : 'Enter your admin password to add or remove designs from live stock. Sessions stay in memory only.'}
              </p>

              <input
                type="password"
                required
                minLength={needsSetup ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={needsSetup ? 'Create password (8+ chars)' : 'Enter password'}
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
                {authLoading
                  ? 'Please wait...'
                  : needsSetup
                    ? 'Save Password & Unlock'
                    : 'Unlock Studio'}
              </button>
            </form>
          ) : (
            <div className="flex flex-col gap-8">
              <form onSubmit={handleCreateProduct} className="flex flex-col gap-4">
                <h3 className="font-display text-xl font-normal text-brand-primary">
                  Add New Design
                </h3>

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
                      placeholder="e.g. Faith Over Fear"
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
                      placeholder="e.g. 2 Timothy 1:7"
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
                  <label htmlFor="stock-image" className="mb-1 block text-[12px] font-medium">
                    Image URL (optional — HTTPS or /assets/ path)
                  </label>
                  <input
                    id="stock-image"
                    type="text"
                    maxLength={400}
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://... or /assets/optimized/..."
                    className="h-10 w-full hairline-all bg-brand-surface px-3 text-[13px] text-brand-primary"
                  />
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

                {/* Color variants editor */}
                <div>
                  <span className="mb-2 block text-[12px] font-medium">
                    Available Colors
                  </span>
                  <div className="mb-2.5 flex flex-wrap gap-2">
                    {colors.map((c) => (
                      <span
                        key={c.color}
                        className="inline-flex items-center gap-2 hairline-all bg-brand-surface px-2.5 py-1 text-[12px]"
                      >
                        <span
                          className="h-3 w-3 rounded-full border border-black/15"
                          style={{ backgroundColor: c.swatchHex }}
                        />
                        <span>{c.color}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setColors((prev) => prev.filter((item) => item.color !== c.color))
                          }
                          aria-label={`Remove ${c.color}`}
                          className="text-brand-secondary hover:text-brand-primary"
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      maxLength={30}
                      value={newColorName}
                      onChange={(e) => setNewColorName(e.target.value)}
                      placeholder="Color name (e.g. Brown)"
                      className="h-9 flex-1 min-w-[140px] hairline-all bg-brand-surface px-3 text-[12px] text-brand-primary"
                    />
                    <input
                      type="color"
                      value={newColorHex}
                      onChange={(e) => setNewColorHex(e.target.value)}
                      aria-label="Pick swatch hex color"
                      className="h-9 w-11 cursor-pointer hairline-all bg-brand-surface p-0.5"
                    />
                    <button
                      type="button"
                      onClick={addColor}
                      className="inline-flex h-9 items-center gap-1 hairline-all bg-brand-surface px-3 text-[12px] font-medium text-brand-primary hover:border-brand-primary"
                    >
                      <Plus className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
                      <span>Add Color</span>
                    </button>
                  </div>
                </div>

                {formMsg && (
                  <p role="status" className="text-[12px] font-medium text-brand-primary">
                    {formMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-11 items-center justify-center bg-brand-btn px-6 text-[12px] font-medium tracking-[0.06em] text-brand-btn-text disabled:opacity-50"
                >
                  {saving ? 'Adding...' : 'Add Design to Stock'}
                </button>
              </form>

              {/* Existing custom designs */}
              <div className="hairline-t pt-6">
                <h3 className="font-display text-lg font-normal text-brand-primary">
                  Custom Added Designs ({customProducts.length})
                </h3>
                {customProducts.length === 0 ? (
                  <p className="mt-2 text-[12px] text-brand-secondary">
                    No extra designs added yet. New designs you add above will appear live in the Collection Grid.
                  </p>
                ) : (
                  <ul className="mt-3 flex flex-col gap-2">
                    {customProducts.map((p) => (
                      <li
                        key={p.id}
                        className="flex items-center justify-between gap-3 hairline-all bg-brand-surface px-4 py-3 text-[13px]"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-brand-primary">{p.name}</p>
                          <p className="tabular-nums text-[12px] text-brand-secondary">
                            {formatPrice(p.promoPrice)} (was {formatPrice(p.regularPrice)}) ·{' '}
                            {p.variants.map((v) => v.color).join(', ')}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id)}
                          aria-label={`Remove ${p.name}`}
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center text-brand-secondary hover:text-brand-primary"
                        >
                          <Trash2 className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
