import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Account, Cart, Order, Store } from '../models/index.js';
import { auth, field, id, requireValue } from '../middleware/http.js';
import { createAccount, emailAddress, publicAccount } from '../services/customers.js';

const router = Router();
function session(req, account) {
  return {
    token: jwt.sign({}, req.app.locals.jwtSecret, { subject: account.id, expiresIn: '8h' }),
    account: publicAccount(account),
  };
}

router.post('/register', async (req, res) => {
  res.status(201).json(session(req, await createAccount(req.body, 'customer')));
});
router.post('/login', async (req, res) => {
  const account = await Account.findOne({ email: emailAddress(req.body.email) }).select('+passwordHash');
  const password = field(req.body.password, 'Password', 72);
  requireValue(account && await bcrypt.compare(password, account.passwordHash), 'Email or password is incorrect.', 401);
  res.json(session(req, account));
});
router.get('/me', auth(), (req, res) => res.json(publicAccount(req.account)));
router.patch('/me/address', auth('customer'), async (req, res) => {
  req.account.address = field(req.body.address, 'Address', 500);
  await req.account.save();
  res.json(publicAccount(req.account));
});
router.get('/admin/accounts', auth('admin'), async (req, res) => {
  const [customers, managers, orders] = await Promise.all([
    Account.find({ role: 'customer' }).sort({ createdAt: -1 }).populate('carts', 'name state').populate('orders', 'timestamp price status'),
    Account.find({ role: 'manager' }).sort({ createdAt: -1 }).populate('store'),
    Order.countDocuments(),
  ]);
  res.json({ customers, managers, orders, stores: await Store.countDocuments() });
});
router.post('/admin/managers', auth('admin'), async (req, res) => {
  res.status(201).json(publicAccount(await createAccount(req.body, 'manager')));
});
router.post('/admin/customers/:id/carts', auth('admin'), async (req, res) => {
  const customer = await Account.findOne({ _id: id(req.params.id), role: 'customer' });
  requireValue(customer, 'Customer unavailable.', 404);
  res.status(201).json(await Cart.create({ customer: customer.id, name: field(req.body.name, 'Cart name', 80) }));
});
export default router;
