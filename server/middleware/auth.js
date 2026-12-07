import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const ID_PATTERN = /^[0-9a-fA-F]{24}$/;

function unauthorized(res) {
  return res.status(401).set('WWW-Authenticate', 'Bearer').json({ error: 'Authentication required' });
}

export async function requireAuth(req, res, next) {
  try {
    const [scheme, token] = (req.get('Authorization') ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) return unauthorized(res);

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    } catch (err) {
      if (err instanceof jwt.JsonWebTokenError) return unauthorized(res);
      throw err;
    }

    if (typeof payload.sub !== 'string' || !ID_PATTERN.test(payload.sub)) return unauthorized(res);

    const user = await User.findById(payload.sub);
    if (!user) return unauthorized(res);

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    next();
  };
}