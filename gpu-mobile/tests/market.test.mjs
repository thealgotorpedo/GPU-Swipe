import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterListings, listingPayload, price } from '../src/market.mjs';
test('deck excludes sold, saved and passed cards and filters manufacturer without case sensitivity', () => {
 const cards = ['a','b','c','d','e'].map(_id => ({ _id, status: _id === 'd' ? 'sold' : 'active', graphicsCard: { gpuManufacturer: _id === 'e' ? 'AMD' : 'nvidia' } }));
 assert.deepEqual(filterListings(cards, 'NVIDIA', ['a'], ['b']).map(x => x._id), ['c']);
});
test('listing body matches backend cents and memory contract', () => {
 const form = {title:' GPU ',modelName:'RTX',gpuManufacturer:'NVIDIA',boardPartner:'',vramGB:'12',price:'349.99',condition:'used',imageUrl:''};
 const body = listingPayload(form); assert.equal(body.priceCents,34999); assert.equal(body.vramGB,12); assert.equal(body.title,'GPU'); assert.deepEqual(body.imageUrls,[]);
 for (const overrides of [{price:''},{price:'-1'},{vramGB:'1.5'},{imageUrl:'http://bad.example/photo.png'}]) assert.throws(() => listingPayload({...form,...overrides}));
});
test('price uses actual cents and currency', () => assert.equal(price({priceCents:34999,currency:'USD'}),'$349.99'));
