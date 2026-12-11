import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const ref = (name, required = true) => ({ type: Schema.Types.ObjectId, ref: name, required });
const string = (maxlength, required = true) => ({ type: String, trim: true, required, maxlength });
const integer = (min, max) => ({ type: Number, required: true, min, max, validate: Number.isSafeInteger });
const role = ['customer', 'manager', 'admin'];

const accountSchema = new Schema({
  name: string(100), mobile: string(30), email: { ...string(254), lowercase: true, unique: true },
  passwordHash: { ...string(100), select: false },
  role: { type: String, enum: role, required: true },
  address: string(500, false),
}, { timestamps: true, toJSON: { virtuals: true } });
accountSchema.virtual('store', { ref: 'Store', localField: '_id', foreignField: 'manager', justOne: true });
accountSchema.virtual('carts', { ref: 'Cart', localField: '_id', foreignField: 'customer' });
accountSchema.virtual('orders', { ref: 'Order', localField: '_id', foreignField: 'customer' });
accountSchema.virtual('wishlist', { ref: 'Wishlist', localField: '_id', foreignField: 'customer', justOne: true });

export const Account = model('Account', accountSchema);

export const Store = model('Store', new Schema({
  name: string(100), address: string(500), mapsUrl: string(1000, false),
  manager: { ...ref('Account'), unique: true },
}, { timestamps: true }));

export const Category = model('Category', new Schema({
  name: string(70), store: ref('Store'),
}).index({ store: 1, name: 1 }, { unique: true }));

export const Product = model('Product', new Schema({
  name: string(100), description: string(1500), price: integer(1, 100000000),
  quantity: integer(0, 100000), store: ref('Store'), category: ref('Category'),
  image: string(1000, false), active: { type: Boolean, default: true },
}, { timestamps: true }).index({ active: 1, createdAt: -1 }));

const cartItem = new Schema({ product: ref('Product'), quantity: integer(1, 99) }, { _id: false });
export const Cart = model('Cart', new Schema({
  name: string(80), customer: ref('Account'), items: [cartItem],
  state: { type: String, enum: ['open', 'purchased', 'deleted'], default: 'open' },
}, { timestamps: true, optimisticConcurrency: true }).index({ customer: 1, state: 1 }));

export const Wishlist = model('Wishlist', new Schema({
  customer: { ...ref('Account'), unique: true }, products: [ref('Product')],
}));

const orderItem = new Schema({
  product: ref('Product'), name: string(100), quantity: integer(1, 99), price: integer(1, 100000000),
}, { _id: false });
export const Order = model('Order', new Schema({
  status: { type: String, enum: ['placed'], default: 'placed' },
  timestamp: { type: Date, default: Date.now },
  price: integer(1, Number.MAX_SAFE_INTEGER), customer: ref('Account'),
  cart: { ...ref('Cart'), unique: true }, address: string(500), items: [orderItem],
  paymentMode: { type: String, enum: ['cod', 'online'], required: true },
  paymentStatus: { type: String, enum: ['due_on_delivery', 'test_paid'], required: true },
}).index({ customer: 1, timestamp: -1 }));

export const BrowseEvent = model('BrowseEvent', new Schema({
  customer: ref('Account'), product: ref('Product', false),
  type: { type: String, enum: ['catalog_view', 'product_click', 'product_view'], required: true },
  timestamp: { type: Date, default: Date.now },
}).index({ customer: 1, timestamp: -1 }));

