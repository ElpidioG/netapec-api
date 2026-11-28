const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../config');
const { HttpError } = require('../errors');

// Reads "Authorization: Bearer <token>" and puts { id, role } on req.user.
function requireAuth(req, _res, next) {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return next(new HttpError(401, 'unauthorized', 'Missing bearer token'));
  try {
    const payload = jwt.verify(token, jwtSecret);
    req.user = { id: Number(payload.sub), role: payload.role };
    next();
  } catch {
    next(new HttpError(401, 'unauthorized', 'Invalid or expired token'));
  }
}

const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new HttpError(403, 'forbidden', 'You do not have access to this resource'));
  }
  next();
};

module.exports = { requireAuth, requireRole };
