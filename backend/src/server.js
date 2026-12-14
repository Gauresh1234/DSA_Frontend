require('dotenv').config();

const { app, sessionStore } = require('./app');
const sequelize = require('./config/database');
const Enquiry = require('./models/Enquiry');

const PORT = process.env.PORT || 5000;

async function ensureEnquirySchema() {
  await Enquiry.sync();
  const queryInterface = sequelize.getQueryInterface();
  const tableName = Enquiry.getTableName();
  const columns = await queryInterface.describeTable(tableName);
  for (const attributeName of [
    'verificationOtpExpiresAt',
    'verificationOtpSentAt',
    'verificationOtpMobile',
  ]) {
    const attribute = Enquiry.rawAttributes[attributeName];
    const columnName = attribute.field || attributeName;
    if (!columns[columnName]) {
      const definition = { type: attribute.type, allowNull: attribute.allowNull };
      if (attribute.defaultValue !== undefined) definition.defaultValue = attribute.defaultValue;
      await queryInterface.addColumn(tableName, columnName, definition);
    }
  }
}

async function startServer() {
  try {
    // Verify database connection
    await sequelize.authenticate();
    console.log('FinConnect database connected successfully.');

    // Initialize persistent session storage
    await sessionStore.sync();
    console.log('FinConnect session storage initialized successfully.');

    // Add the enquiry table without altering existing customer data.
    await ensureEnquirySchema();
    console.log('FinConnect enquiry storage initialized successfully.');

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
