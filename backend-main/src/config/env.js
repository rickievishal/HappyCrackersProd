// const path = require('path');
require("dotenv").config();
const path = require("path");
function readRequired(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function parseOrigins(value) {
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function loadConfig() {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const sessionSecret = readRequired('SESSION_SECRET');
  const adminPassword = readRequired('ADMIN_PASSWORD');

  if (sessionSecret.length < 32) {
    throw new Error('SESSION_SECRET must be at least 32 characters');
  }
  if (adminPassword.length < 12) {
    throw new Error('ADMIN_PASSWORD must be at least 12 characters');
  }

  return {
    nodeEnv,
    isProduction: nodeEnv === 'production',
    port: Number(process.env.PORT) || 8080,
    mongoUri: readRequired('MONGODB_CONNECT_URI'),
    adminUsername: readRequired('ADMIN_USERNAME'),
    adminPassword,
    sessionSecret,
    sessionTtlSeconds: Number(process.env.SESSION_TTL_SECONDS) || 8 * 60 * 60,
    googleClientId: process.env.GOOGLE_CLIENT_ID?.trim() || '',
    allowedOrigins: parseOrigins(
      process.env.ALLOWED_ORIGINS || 'http://localhost:3000'
    ),
    publicBaseUrl:
      process.env.PUBLIC_BASE_URL || `http://localhost:${Number(process.env.PORT) || 8080}`,
    uploadDirectory: path.resolve(__dirname, '../../uploads'),
    taxRate: Number(process.env.TAX_RATE) || 0.18,
    sellerState: process.env.SELLER_STATE || 'Tamil Nadu',
    company: {
      name: process.env.COMPANY_NAME || 'Happy Crackers',
      gstin: process.env.COMPANY_GSTIN || '',
      officeAddress:
        process.env.COMPANY_OFFICE_ADDRESS ||
        '15/1F, P.K.N, Bypass Rd, near Srinivasa Mess, Sivakasi, Tamil Nadu 626189',
      factoryAddress: process.env.COMPANY_FACTORY_ADDRESS || 'Sivakasi',
      phone: process.env.COMPANY_PHONE || '94439 19192, 75980 07270',
    },
  };
}

let cachedConfig;

function getConfig() {
  if (!cachedConfig) {
    cachedConfig = loadConfig();
  }
  return cachedConfig;
}

module.exports = {
  get config() {
    return getConfig();
  },
  getConfig,
  loadConfig,
};
