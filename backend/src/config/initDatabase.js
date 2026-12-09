const sequelize = require('./database');

const {
  Customer,
  CustomerCredential,
  SecurityQuestion,
  CustomerSecurityAnswer,
  CustomerOtp,
} = require('../models');

async function initializeDatabase() {
  try {
    await sequelize.authenticate();
    console.log('Database connection successful.');

    // Create tables without deleting existing records.
    await Customer.sync();
    await SecurityQuestion.sync();
    await CustomerCredential.sync();
    await CustomerSecurityAnswer.sync();
    await CustomerOtp.sync();

    console.log('FinConnect customer tables created successfully.');
  } catch (error) {
    console.error('Database initialization failed:', error.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

initializeDatabase();
