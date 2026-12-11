import mongoose from 'mongoose';
import { createApp } from './app.js';
import * as models from './models/index.js';

const { MONGODB_URI, JWT_SECRET, PORT = '4000' } = process.env;
if (!MONGODB_URI || !JWT_SECRET || JWT_SECRET.length < 24) {
  throw new Error('Set MONGODB_URI and a JWT_SECRET of at least 24 characters in .env.');
}
await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
await Promise.all(Object.values(models).map(model => model.init()));
createApp(JWT_SECRET).listen(Number(PORT), '127.0.0.1', () => {
  console.log(`Threadline is listening at http://localhost:${PORT}`);
});
