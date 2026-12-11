import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import * as models from '../src/models/index.js';
import { createAccount } from '../src/services/customers.js';

let replica;
let server;
let base;
const password = 'test-password';
const details = { name: 'Test User', mobile: '+91 9000000000', password };
async function request(path, method = 'GET', data, token) {
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(data ? { 'Content-Type': 'application/json' } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  return { status: response.status, body: response.status === 204 ? null : await response.json() };
}
const login = async email => (await request('/login', 'POST', { email, password })).body.token;

before(async () => {
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger', configSettings: { electionTimeoutMillis: 3000 } } });
  await mongoose.connect(replica.getUri());
  await Promise.all(Object.values(models).map(model => model.init()));
  await createAccount({ ...details, email: 'admin@example.test' }, 'admin');
  await createAccount({ ...details, email: 'manager@example.test' }, 'manager');
  server = createApp('test-secret-at-least-24-characters').listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  await mongoose.disconnect();
  await replica?.stop();
});

test('roles, wishlist, cart ownership, browsing history, and atomic test checkout', async () => {
  const admin = await login('admin@example.test');
  const manager = await login('manager@example.test');
  const registration = await request('/register', 'POST', { ...details, email: 'customer@example.test', role: 'admin' });
  assert.equal(registration.status, 201);
  const { token, account } = registration.body;
  assert.equal(account.role, 'customer');
  assert.equal((await request('/admin/accounts', 'GET', null, token)).status, 403);
  assert.equal((await request('/manager/store', 'POST', { name: 'Shop', address: 'First address' }, manager)).status, 201);
  assert.equal((await request('/manager/store', 'PATCH', { name: 'Shop', address: 'Second address' }, manager)).body.address, 'Second address');
  const { body: category } = await request('/manager/categories', 'POST', { name: 'Tops' }, manager);
  const { body: product } = await request('/manager/products', 'POST', {
    name: 'Tee', description: 'Cotton', quantity: 2, price: 19999, category: category._id,
  }, manager);
  assert.equal((await request(`/products/${product._id}`)).status, 200);
  for (const type of ['catalog_view', 'product_click', 'product_view']) {
    assert.equal((await request('/history', 'POST', { type, product: product._id }, token)).status, 204);
  }
  assert.equal(await models.BrowseEvent.countDocuments(), 3);
  const { body: cart } = await request(`/admin/customers/${account._id}/carts`, 'POST', { name: 'Holiday' }, admin);
  assert.equal((await request('/carts', 'GET', null, token)).body.length, 2);
  const other = await request('/register', 'POST', { ...details, email: 'other@example.test' });
  assert.equal((await request(`/carts/${cart._id}`, 'DELETE', null, other.body.token)).status, 404);
  assert.equal((await request(`/wishlist/${product._id}`, 'PUT', null, token)).status, 204);
  assert.equal((await request('/wishlist', 'GET', null, token)).body.length, 1);
  assert.equal((await request(`/carts/${cart._id}/items/${product._id}`, 'PUT',
    { quantity: 2, add: true, fromWishlist: true }, token)).status, 204);
  assert.equal((await request('/wishlist', 'GET', null, token)).body.length, 0);
  assert.equal((await request('/me/address', 'PATCH', { address: 'Delivery address' }, token)).status, 200);
  const checkout = `/carts/${cart._id}/checkout`;
  assert.equal((await request(checkout, 'POST', { paymentMode: 'online', testResult: 'declined' }, token)).status, 402);
  assert.equal((await request(`/products/${product._id}`)).body.quantity, 2);
  const buy = () => request(checkout, 'POST', { paymentMode: 'online', testResult: 'approved' }, token);
  const [first, second] = await Promise.all([buy(), buy()]);
  assert.equal(first.status, 201);
  assert.equal(second.status, 201);
  assert.equal(first.body._id, second.body._id);
  assert.equal(first.body.price, 39998);
  assert.equal((await request(`/products/${product._id}`)).body.quantity, 0);
  assert.equal((await request('/orders', 'GET', null, token)).body.length, 1);
  const { body: [defaultCart] } = await request('/carts', 'GET', null, token);
  assert.equal((await request(`/carts/${defaultCart._id}`, 'DELETE', null, token)).status, 204);
  assert.equal((await request(`/manager/products/${product._id}`, 'DELETE', null, manager)).status, 204);
  assert.equal((await request(`/products/${product._id}`)).status, 404);
  assert.equal((await request('/orders', 'GET', null, token)).body[0].items[0].name, 'Tee');
});

test('demo seed can be rerun and a seeded customer can pay on delivery', async () => {
  const seed = () => promisify(execFile)(process.execPath, ['server/src/seed.js'], {
    env: { ...process.env, MONGODB_URI: replica.getUri(), SEED_PASSWORD: password },
  });
  await seed();
  await seed();
  const catalog = await request('/products');
  assert.equal(catalog.body.length, 4);
  const token = await login('customer@threadline.test');
  const { body: [cart] } = await request('/carts', 'GET', null, token);
  const product = catalog.body[0];
  assert.equal((await request('/me/address', 'PATCH', { address: 'Delivery address' }, token)).status, 200);
  assert.equal((await request('/carts/' + cart._id + '/items/' + product._id, 'PUT', { quantity: 1 }, token)).status, 204);
  const order = await request('/carts/' + cart._id + '/checkout', 'POST', { paymentMode: 'cod' }, token);
  assert.equal(order.status, 201);
  assert.equal(order.body.paymentStatus, 'due_on_delivery');
  assert.equal((await request('/products/' + product._id)).body.quantity, product.quantity - 1);
});
