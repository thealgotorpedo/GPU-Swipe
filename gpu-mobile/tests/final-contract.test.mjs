import test from 'node:test';
import assert from 'node:assert/strict';
import { listingPayload, listingRoute, resetTokenFromLink, validateImages, filterListings } from '../src/market.mjs';
const form = { title: 'RTX', modelName: 'RTX 4090', gpuManufacturer: 'NVIDIA', boardPartner: '', price: '450.25', vramGB: '24', condition: 'used', imageUrl: '' };
test('marketplace model search and inventory title search use distinct final API parameters', () => {
  assert.equal(listingRoute({ search: 'RTX & RX', page: 2 }), 'listings?model=RTX%20%26%20RX&page=2');
  assert.equal(listingRoute({ mine: true, status: 'sold', search: 'ASUS', page: 3 }), 'listings?mine=true&status=sold&search=ASUS&page=3');
  assert.throws(() => listingRoute({ search: 'x'.repeat(101) }));
});
test('listing payload preserves four photos and exact cents', () => {
  const photos = Array.from({ length: 4 }, (_, i) => `https://example.com/${i}.jpg`);
  const payload = listingPayload(form, photos);
  assert.equal(payload.priceCents, 45025); assert.deepEqual(payload.imageUrls, photos); assert.equal(payload.vramGB, 24);
  assert.throws(() => listingPayload({ ...form, imageUrl: 'https://example.com/fifth.jpg' }, photos));
});
test('photo validation handles base64 byte boundary and unsafe image sources', () => {
  const exact = `data:image/jpeg;base64,${Buffer.alloc(1024 * 1024, 255).toString('base64')}`;
  assert.equal(validateImages([exact]).length, 1);
  const tooLarge = `data:image/jpeg;base64,${Buffer.alloc(1024 * 1024 + 1, 255).toString('base64')}`;
  assert.throws(() => validateImages([tooLarge]));
  for (const value of ['http://example.com/a.png', 'https://user:pass@example.com/a.png', 'file:///photo.jpg', 'data:image/svg+xml;base64,AAAA']) assert.throws(() => validateImages([value]));
});
test('reset token accepts emailed web links and app links, rejects invalid tokens', () => {
  const token = 'a'.repeat(64);
  assert.equal(resetTokenFromLink(`https://gpu.example/reset-password?token=${token}`), token);
  assert.equal(resetTokenFromLink(`gpuswipe://reset-password?token=${token}`), token);
  assert.equal(resetTokenFromLink('https://gpu.example/reset-password?token=broken'), '');
  assert.equal(resetTokenFromLink('javascript:alert(1)'), '');
});
test('swipe deck ignores sold, saved and passed GPUs without requiring a hardware model', () => {
  const items = [{ _id: 'a', status: 'active', graphicsCard: null }, { _id: 'b', status: 'sold' }, { _id: 'c', status: 'active' }];
  assert.deepEqual(filterListings(items, 'AMD', [], []), []);
  assert.deepEqual(filterListings(items, 'All', ['c'], []), [items[0]]);
});
