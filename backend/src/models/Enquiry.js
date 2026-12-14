const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Enquiry = sequelize.define('Enquiry', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  customerId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: { model: 'customers', key: 'id' },
  },
  enquiryCode: { type: DataTypes.STRING(40), allowNull: false, unique: true },
  product: { type: DataTypes.STRING(80), allowNull: false, defaultValue: 'Home loan' },
  status: {
    type: DataTypes.ENUM('draft', 'submitted', 'documents_verified', 'with_lender', 'sanctioned', 'disbursed'),
    allowNull: false,
    defaultValue: 'draft',
  },
  currentStep: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  formData: { type: DataTypes.JSON, allowNull: false },
  documents: { type: DataTypes.JSON, allowNull: false },
  replies: { type: DataTypes.JSON, allowNull: false },
  history: { type: DataTypes.JSON, allowNull: false },
  verificationOtpExpiresAt: { type: DataTypes.DATE, allowNull: true },
  verificationOtpSentAt: { type: DataTypes.DATE, allowNull: true },
  verificationOtpMobile: { type: DataTypes.STRING(20), allowNull: true },
}, {
  tableName: 'loan_enquiries',
  timestamps: true,
});

module.exports = Enquiry;
