export function filterListings(listings, brand, saved, skipped) {
  return listings.filter(item => item.status === 'active' && !saved.includes(item._id) && !skipped.includes(item._id) && (brand === 'All' || item.graphicsCard?.gpuManufacturer?.toLowerCase() === brand.toLowerCase()));
}
export function price(listing) {
  try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: listing.currency || 'USD', maximumFractionDigits: 2 }).format(listing.priceCents / 100); }
  catch { return `${(listing.priceCents / 100).toFixed(2)} ${listing.currency}`; }
}
export function validateImages(images) {
  if (!Array.isArray(images) || images.length > 4) throw new Error('Choose up to four photos.');
  for (const image of images) {
    if (typeof image !== 'string') throw new Error('Invalid photo.');
    if (image.startsWith('https://') && image.length <= 2048) {
      const url = new URL(image);
      if (url.hostname && !url.username && !url.password) continue;
    }
    const match = image.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
    if (!match || match[2].length % 4) throw new Error('Choose a JPEG, PNG, WebP, or HTTPS photo.');
    const bytes = match[2].length * 3 / 4 - (match[2].endsWith('==') ? 2 : match[2].endsWith('=') ? 1 : 0);
    if (bytes > 1024 * 1024) throw new Error('Each photo must be at most 1 MB.');
  }
  return images;
}
export function listingPayload(form, images = []) {
  const amount = Number(form.price), memory = Number(form.vramGB);
  if (![form.title, form.modelName, form.gpuManufacturer].every(v => v.trim()) || !form.price.trim() || !Number.isFinite(amount) || amount < 0 || !Number.isSafeInteger(Math.round(amount * 100)) || !Number.isInteger(memory) || memory <= 0 || !['new', 'used', 'refurbished'].includes(form.condition)) throw new Error('Add a title, model, manufacturer, valid price, condition, and positive whole-number VRAM.');
  const urls = [...images, ...(form.imageUrl?.trim() ? [form.imageUrl.trim()] : [])];
  return { title: form.title.trim(), modelName: form.modelName.trim(), gpuManufacturer: form.gpuManufacturer.trim(), boardPartner: form.boardPartner.trim(), vramGB: memory, priceCents: Math.round(amount * 100), condition: form.condition, imageUrls: validateImages(urls) };
}
export function listingRoute({ mine = false, status = 'active', search = '', page = 1 } = {}) {
  if (search.length > 100) throw new Error('Search must be at most 100 characters.');
  return mine ? `listings?mine=true&status=${encodeURIComponent(status)}&search=${encodeURIComponent(search.trim())}&page=${page}` : `listings?model=${encodeURIComponent(search.trim())}&page=${page}`;
}
export function resetTokenFromLink(value) {
  const raw = value.trim();
  if (/^[a-f0-9]{64}$/.test(raw)) return raw;
  try { const url = new URL(raw); if (!['https:', 'http:', 'gpuswipe:'].includes(url.protocol)) return ''; const token = url.searchParams.get('token') || ''; return /^[a-f0-9]{64}$/.test(token) ? token : ''; } catch { return ''; }
}
