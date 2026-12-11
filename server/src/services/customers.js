import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { Account, Cart, Wishlist } from '../models/index.js';
import { field, requireValue } from '../middleware/http.js';

export function emailAddress(value) {
  const email = field(value, 'Email', 254).toLowerCase();
  requireValue(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'Enter a valid email address.');
  return email;
}

export async function createAccount(body, role) {
  const password = field(body.password, 'Password', 72);
  requireValue(password.length >= 8 && Buffer.byteLength(password) <= 72, 'Use a password of at least 8 characters and at most 72 bytes.');
  const mobile = field(body.mobile, 'Mobile number', 30);
  requireValue(/^\+?[\d ()-]{7,30}$/.test(mobile) && mobile.replace(/\D/g, '').length >= 7, 'Enter a valid mobile number.');
  const data = {
    name: field(body.name, 'Name', 100), email: emailAddress(body.email),
    mobile, role, passwordHash: await bcrypt.hash(password, 12),
  };
  if (role !== 'customer') return Account.create(data);
  return mongoose.connection.transaction(async session => {
    const account = await new Account(data).save({ session });
    await new Cart({ name: 'My cart', customer: account.id }).save({ session });
    await new Wishlist({ customer: account.id }).save({ session });
    return account;
  });
}

export const publicAccount = account => ({
  _id: account.id, name: account.name, role: account.role, email: account.email,
  address: account.address, mobile: account.mobile,
});

