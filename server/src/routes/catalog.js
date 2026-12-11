import { Router } from 'express';
import { BrowseEvent, Category, Product, Store } from '../models/index.js';
import { auth, field, id, requireValue, url } from '../middleware/http.js';

const router = Router();
const productInfo = ['store', 'category'];
router.get('/products', async (req, res) => {
  res.json(await Product.find({ active: true }).populate(productInfo).sort({ createdAt: -1 }));
});
router.get('/products/:id', async (req, res) => {
  const product = await Product.findOne({ _id: id(req.params.id), active: true }).populate(productInfo);
  requireValue(product, 'Product unavailable.', 404);
  res.json(product);
});
router.post('/history', auth('customer'), async (req, res) => {
  const { type, product } = req.body;
  requireValue(['catalog_view', 'product_click', 'product_view'].includes(type), 'Invalid browsing event.');
  if (type !== 'catalog_view') {
    requireValue(await Product.exists({ _id: id(product), active: true }), 'Product unavailable.', 404);
  }
  await BrowseEvent.create({ type, customer: req.account.id, product: type === 'catalog_view' ? undefined : product });
  res.sendStatus(204);
});

const getStore = req => Store.findOne({ manager: req.account.id });
const storeData = body => ({
  name: field(body.name, 'Store name', 100), address: field(body.address, 'Store address', 500),
  mapsUrl: url(body.mapsUrl, 'Google Maps link'),
});

router.use('/manager', auth('manager'));
router.get('/manager/store', async (req, res) => {
  const store = await getStore(req);
  if (!store) return res.json({ store: null, categories: [], products: [] });
  const [categories, products] = await Promise.all([
    Category.find({ store: store.id }).sort('name'),
    Product.find({ store: store.id, active: true }).populate('category').sort('-createdAt'),
  ]);
  res.json({ store, categories, products });
});
router.post('/manager/store', async (req, res) => {
  res.status(201).json(await Store.create({ ...storeData(req.body), manager: req.account.id }));
});
router.patch('/manager/store', async (req, res) => {
  const store = await getStore(req);
  requireValue(store, 'Add a store first.', 404);
  Object.assign(store, storeData(req.body));
  res.json(await store.save());
});
async function managerStore(req, res, next) {
  req.store = await getStore(req);
  requireValue(req.store, 'Add a store first.', 404);
  next();
}
router.post('/manager/categories', managerStore, async (req, res) => {
  res.status(201).json(await Category.create({ name: field(req.body.name, 'Category', 70), store: req.store.id }));
});
function stock(value) {
  requireValue(Number.isSafeInteger(value) && value >= 0 && value <= 100000, 'Stock must be a whole number between 0 and 100,000.');
  return value;
}
router.post('/manager/products', managerStore, async (req, res) => {
  const { name, description, price, quantity, category, image } = req.body;
  requireValue(await Category.exists({ _id: id(category), store: req.store.id }), 'Choose a category from your store.');
  requireValue(Number.isSafeInteger(price) && price >= 1 && price <= 100000000, 'Enter a positive price with no more than two decimal places.');
  res.status(201).json(await Product.create({
    name: field(name, 'Product name', 100), description: field(description, 'Description', 1500),
    price, quantity: stock(quantity), category, image: url(image, 'Image link'), store: req.store.id,
  }));
});
router.patch('/manager/products/:id/stock', managerStore, async (req, res) => {
  const product = await Product.findOneAndUpdate(
    { _id: id(req.params.id), store: req.store.id, active: true },
    { quantity: stock(req.body.quantity) }, { returnDocument: 'after' },
  );
  requireValue(product, 'Product unavailable.', 404);
  res.json(product);
});
router.delete('/manager/products/:id', managerStore, async (req, res) => {
  const product = await Product.findOneAndUpdate({ _id: id(req.params.id), store: req.store.id, active: true }, { active: false });
  requireValue(product, 'Product unavailable.', 404);
  res.sendStatus(204);
});
export default router;
