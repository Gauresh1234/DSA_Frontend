require('dotenv').config();

const { app, sessionStore } = require('./app');
const sequelize = require('./config/database');

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    // Verify database connection
    await sequelize.authenticate();
    console.log('FinConnect database connected successfully.');

    // Initialize persistent session storage
    await sessionStore.sync();
    console.log('FinConnect session storage initialized successfully.');

    // Start Express server
    app.listen(PORT, () => {
      console.log(`FinConnect API running at http://localhost:${PORT}`);
    });

  } catch (error) {
    console.error('Failed to start FinConnect:', error.message);
    process.exit(1);
  }
}

startServer();
