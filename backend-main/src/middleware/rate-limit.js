const { AppError } = require('../lib/errors');

function createRateLimiter({ windowMs, max }) {
  const attempts = new Map();

  const interval = setInterval(() => {
    const now = Date.now();
    for (const [key, value] of attempts) {
      if (value.resetAt <= now) attempts.delete(key);
    }
  }, windowMs);
  interval.unref();

  return function rateLimit(req, _res, next) {
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const current = attempts.get(key);

    if (!current || current.resetAt <= now) {
      attempts.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    current.count += 1;
    if (current.count > max) {
      return next(new AppError(429, 'Too many requests. Try again later.'));
    }
    next();
  };
}

module.exports = { createRateLimiter };
