const sequelize = require('./src/config/database');

async function testConnection() {
  try {
    await sequelize.authenticate();
    console.log('SUCCESS: FinConnect database connected!');
  } catch (error) {
    console.error('DATABASE CONNECTION FAILED:', error.message);
  } finally {
    await sequelize.close();
  }
}

testConnection();
