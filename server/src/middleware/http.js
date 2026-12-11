import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { Account } from '../models/index.js';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function requireValue(condition, message, status = 400) {
  if (!condition) throw new HttpError(status, message);
}

export function id(value) {
  requireValue(mongoose.isObjectIdOrHexString(value), 'Invalid identifier.');
  return value;
}

export function field(value, name, max) {
  requireValue(typeof value === 'string' && value.trim() && value.trim().length <= max,
    `${name} is required and must be at most ${max} characters.`);
  return value.trim();
}

export function url(value, name) {
  if (!value) return undefined;
  const candidate = field(value, name, 1000);
  let parsed;
  try { parsed = new URL(candidate); } catch { throw new HttpError(400, `${name} must be a valid URL.`); }
  requireValue(['https:', 'http:'].includes(parsed.protocol), `${name} must use HTTP or HTTPS.`);
  return parsed.href;
}

export function auth(...roles) {
  return async (req, res, next) => {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    let claims;
    try { claims = jwt.verify(token || '', req.app.locals.jwtSecret, { algorithms: ['HS256'] }); }
    catch { throw new HttpError(401, 'Sign in to continue.'); }
    req.account = await Account.findById(claims.sub);
    requireValue(req.account, 'Account unavailable.', 401);
    requireValue(!roles.length || roles.includes(req.account.role), 'You do not have access to this action.', 403);
    next();
  };
}

export function errors(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.code === 11000 || error.name === 'VersionError') return res.status(409).json({ message: 'This record already exists or changed. Refresh and try again.' });
  if (error.name === 'ValidationError' || error.name === 'CastError') return res.status(400).json({ message: error.message });
  if (error.status >= 400 && error.status < 500) return res.status(error.status).json({ message: error.message });
  console.error(req.method, req.path, error);
  res.status(500).json({ message: 'Something went wrong. Please try again.' });
}

