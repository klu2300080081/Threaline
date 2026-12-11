import mongoose from 'mongoose';
import * as models from './models/index.js';
import { createAccount } from './services/customers.js';

const { Account, Store, Category, Product } = models;
const { MONGODB_URI, SEED_PASSWORD } = process.env;
if (!MONGODB_URI || !SEED_PASSWORD) throw new Error('Set MONGODB_URI and SEED_PASSWORD in .env.');
await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
try {
  await Promise.all(Object.values(models).map(model => model.init()));
  async function account(name, email, role) {
    return await Account.findOne({ email }) ?? createAccount({ name, email, password: SEED_PASSWORD, mobile: '+91 9000000000' }, role);
  }
  await account('Demo Admin', 'admin@threadline.test', 'admin');
  const manager = await account('Demo Manager', 'manager@threadline.test', 'manager');
  await account('Demo Customer', 'customer@threadline.test', 'customer');
  const store = await Store.findOneAndUpdate({ manager: manager.id }, {
    $setOnInsert: { name: 'Threadline Studio', address: 'Bengaluru, Karnataka', mapsUrl: 'https://maps.google.com/?q=Bengaluru' },
  }, { upsert: true, returnDocument: 'after' });
  const catalog = [
    ['The Canvas Cap', 'Accessories', 89900, 'photo-1588850561407-ed78c282e89b', 'A washed cotton cap with an adjustable back and a soft, lived-in finish.'],
    ['Straight-Leg Denim', 'Bottoms', 249900, 'photo-1542272604-787c3835535d', 'Classic straight-leg denim with a relaxed fit and a mid-rise waist.'],
    ['The Everyday Tee', 'Tops', 119900, 'photo-1521572163474-6864f9cf17ab', 'A soft cotton crewneck with an easy, relaxed fit for everyday wear.'],
    ['The Studio Layer', 'Outerwear', 349900, 'photo-1543076447-215ad9ba6923', 'An easy outer layer with a roomy cut and practical pockets.'],
  ];
  for (const [name, categoryName, price, photo, description] of catalog) {
    const category = await Category.findOneAndUpdate({ name: categoryName, store: store.id }, {}, { upsert: true, returnDocument: 'after' });
    await Product.updateOne({ store: store.id, name }, {
      $setOnInsert: { price, category: category.id, description, quantity: 24, image: `https://images.unsplash.com/${photo}?auto=format&fit=crop&w=750&q=82` },
    }, { upsert: true });
  }
  console.log('Demo accounts and catalog are ready.');
} finally {
  await mongoose.disconnect();
}
