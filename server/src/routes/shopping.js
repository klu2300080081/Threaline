import { Router } from 'express';
import mongoose from 'mongoose';
import { Cart, Order, Product, Wishlist } from '../models/index.js';
import { auth, id, requireValue } from '../middleware/http.js';
import { checkout, quoteCart } from '../services/checkout.js';

const router = Router();
router.use(['/wishlist', '/carts', '/orders'], auth('customer'));
const filter = req => ({ _id: id(req.params.cart), customer: req.account.id, state: 'open' });

router.get('/wishlist', async (req, res) => {
  const list = await Wishlist.findOne({ customer: req.account.id }).populate({
    path: 'products', match: { active: true }, populate: { path: 'category' },
  });
  res.json(list?.products ?? []);
});
router.put('/wishlist/:product', async (req, res) => {
  const product = id(req.params.product);
  requireValue(await Product.exists({ _id: product, active: true }), 'Product unavailable.', 404);
  await Wishlist.updateOne({ customer: req.account.id }, { $addToSet: { products: product } }, { upsert: true });
  res.sendStatus(204);
});
router.delete('/wishlist/:product', async (req, res) => {
  await Wishlist.updateOne({ customer: req.account.id }, { $pull: { products: id(req.params.product) } });
  res.sendStatus(204);
});

router.get('/carts', async (req, res) => {
  const carts = await Cart.find({ customer: req.account.id, state: 'open' }).populate('items.product').sort('createdAt');
  res.json(carts.map(quoteCart));
});
router.put('/carts/:cart/items/:product', async (req, res) => {
  const productId = id(req.params.product);
  const { quantity, add = false, fromWishlist = false } = req.body;
  requireValue(Number.isSafeInteger(quantity) && quantity >= 0 && quantity <= 99, 'Choose a quantity between 0 and 99.');
  await mongoose.connection.transaction(async session => {
    const cart = await Cart.findOne(filter(req)).session(session);
    requireValue(cart, 'Cart unavailable.', 404);
    const existing = cart.items.find(item => String(item.product) === productId);
    const next = quantity + (add ? existing?.quantity ?? 0 : 0);
    if (next === 0) {
      cart.items = cart.items.filter(item => String(item.product) !== productId);
    } else {
      const product = await Product.findOne({ _id: productId, active: true }).session(session);
      requireValue(product && next <= 99 && next <= product.quantity, 'Requested quantity is unavailable.', 409);
      if (fromWishlist) {
        const moved = await Wishlist.updateOne({ customer: req.account.id, products: productId },
          { $pull: { products: productId } }, { session });
        requireValue(moved.matchedCount, 'This product is no longer in your wishlist.', 409);
      }
      if (existing) existing.quantity = next;
      else cart.items.push({ product: productId, quantity: next });
    }
    await cart.save({ session });
  });
  res.sendStatus(204);
});
router.delete('/carts/:cart', async (req, res) => {
  const cart = await Cart.findOneAndUpdate(filter(req), { $set: { state: 'deleted' }, $inc: { __v: 1 } });
  requireValue(cart, 'Cart unavailable.', 404);
  res.sendStatus(204);
});
router.post('/carts/:cart/checkout', async (req, res) => {
  res.status(201).json(await checkout(req.account.id, id(req.params.cart), req.body));
});
router.get('/orders', async (req, res) => res.json(await Order.find({ customer: req.account.id }).sort('-timestamp')));
export default router;
