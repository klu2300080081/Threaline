import mongoose from 'mongoose';
import { Account, Cart, Order, Product } from '../models/index.js';
import { requireValue } from '../middleware/http.js';

export function quoteCart(cart) {
  const items = cart.items.map(item => {
    const product = item.product;
    const available = Boolean(product?.active && product.quantity >= item.quantity);
    return { product, quantity: item.quantity, available };
  });
  return {
    _id: cart.id, name: cart.name, items,
    totalProducts: items.reduce((sum, item) => sum + item.quantity, 0),
    totalPrice: items.reduce((sum, item) => sum + (item.product?.active ? item.product.price * item.quantity : 0), 0),
  };
}

export function simulatePayment(mode, testResult) {
  requireValue(['online', 'cod'].includes(mode), 'Choose a payment mode.');
  if (mode === 'cod') return 'due_on_delivery';
  requireValue(['approved', 'declined'].includes(testResult), 'Choose a test payment result.');
  requireValue(testResult === 'approved', 'Test payment declined. Your cart is unchanged.', 402);
  return 'test_paid';
}

export async function checkout(customer, cartId, { paymentMode, testResult }) {
  return mongoose.connection.transaction(async session => {
    const previous = await Order.findOne({ cart: cartId, customer }).session(session);
    if (previous) return previous;
    const account = await Account.findById(customer).session(session);
    const cart = await Cart.findOne({ _id: cartId, customer, state: 'open' }).session(session);
    requireValue(cart, 'Cart unavailable.', 404);
    requireValue(account.address, 'Add a shipping address before checkout.');
    requireValue(cart.items.length, 'This cart is empty.');
    const paymentStatus = simulatePayment(paymentMode, testResult);
    const items = [];
    let price = 0;
    for (const item of cart.items) {
      const product = await Product.findOneAndUpdate(
        { _id: item.product, active: true, quantity: { $gte: item.quantity } },
        { $inc: { quantity: -item.quantity } },
        { session, returnDocument: 'before' },
      );
      requireValue(product, 'An item is no longer available in the requested quantity.', 409);
      items.push({ product: product.id, name: product.name, quantity: item.quantity, price: product.price });
      price += product.price * item.quantity;
    }
    cart.state = 'purchased';
    await cart.save({ session });
    return new Order({ price, items, customer, cart: cartId, address: account.address, paymentMode, paymentStatus })
      .save({ session });
  });
}

