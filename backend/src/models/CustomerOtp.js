const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const CustomerOtp = sequelize.define('CustomerOtp', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },

  customerId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'customers',
      key: 'id',
    },
  },

  channel: {
    type: DataTypes.ENUM('email', 'sms'),
    allowNull: false,
  },

  purpose: {
    type: DataTypes.ENUM(
      'registration',
      'password_reset',
      'email_change'
    ),
    allowNull: false,
    defaultValue: 'registration',
  },

  destination: {
    type: DataTypes.STRING(254),
    allowNull: false,
  },

  otpHash: {
    type: DataTypes.STRING(255),
    allowNull: false,
  },

  expiresAt: {
    type: DataTypes.DATE,
    allowNull: false,
  },

  attempts: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
  },

  verifiedAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },

  sentAt: {
    type: DataTypes.DATE,
    allowNull: false,
  },
}, {
  tableName: 'customer_otps',
  timestamps: true,
  indexes: [
    { fields: ['customerId'] },
    { fields: ['expiresAt'] },
    { fields: ['customerId', 'purpose', 'channel'] },
  ],
});

module.exports = CustomerOtp;
