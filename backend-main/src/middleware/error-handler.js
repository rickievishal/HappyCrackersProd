const { AppError } = require('../lib/errors');

function notFoundHandler(req, _res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.path}`));
}

function errorHandler(error, _req, res, _next) {
  const statusCode =
    error.statusCode ||
    (error.name === 'ValidationError' || error.name === 'MulterError' ? 400 : 500);
  const message = statusCode >= 500 ? 'Internal server error' : error.message;

  if (statusCode >= 500) {
    console.error(error);
  }

  res.status(statusCode).json({
    error: {
      message,
      ...(error.details ? { details: error.details } : {}),
    },
  });
}

module.exports = { errorHandler, notFoundHandler };
