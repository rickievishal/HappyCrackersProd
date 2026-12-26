const { connectDatabase, disconnectDatabase } = require('./src/config/database');
const { config } = require('./src/config/env');
const { createApp } = require('./src/app');
require("dotenv").config();
async function startServer() {
  await connectDatabase();

  const app = createApp();
  const server = app.listen(config.port, () => {
    console.log(`HappyCrackers API listening on port ${config.port}`);
  });

  let isShuttingDown = false;
  const shutdown = async (signal) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(`${signal} received. Shutting down.`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((error) => {
  console.error(error.stack);
  process.exit(1);
});
