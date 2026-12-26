const path = require('path');
const cors = require('cors');
const express = require('express');
const { config } = require('./config/env');

const authRoutes = require('./routes/auth-routes');
const customerRoutes = require('./routes/customer-routes');
const invoiceRoutes = require('./routes/invoice-routes');
const orderRoutes = require('./routes/order-routes');
const productRoutes = require('./routes/product-routes');
const uploadRoutes = require('./routes/upload-routes');
const { errorHandler, notFoundHandler } = require('./middleware/error-handler');
const { securityHeaders } = require('./middleware/security');
const { AppError } = require('./lib/errors');

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(securityHeaders);
  app.use(
    cors({
      credentials: true,
      origin(origin, callback) {
        if (!origin || config.allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        callback(new AppError(403, 'CORS origin denied'));
      },
    })
  );
  

  app.use(express.json({ limit: '1mb' }));
  app.use('/uploads', express.static(path.resolve(config.uploadDirectory), { maxAge: '1d' }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/auth', authRoutes);
  app.use('/customers', customerRoutes);
  app.use('/invoices', invoiceRoutes);
  app.use('/products', productRoutes);
  app.use('/orders', orderRoutes);
  app.use('/order', orderRoutes);
  app.use('/upload-image', uploadRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
