import test from 'node:test';
import assert from 'node:assert';
import { price } from './order.js';
const items = [{ id: 1, price: 100, restaurant_id: 1 }, { id: 2, price: 50, restaurant_id: 2 }];
test('total includes delivery fee', () => assert.strictEqual(price([{ id: 1, qty: 2 }], items).total, 230));
test('mixed restaurants rejected', () => assert.throws(() => price([{ id: 1, qty: 1 }, { id: 2, qty: 1 }], items)));
test('bad quantity rejected', () => assert.throws(() => price([{ id: 1, qty: -1 }], items)));
