const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const CustomerCredential = sequelize.define('CustomerCredential', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  customerId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    unique: true,
    references: {
      model: 'customers',
      key: 'id',
    },
  },
  passwordHash: {
    type: DataTypes.STRING(255),
    allowNull: false,
  },
  passwordChangedAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },
}, {
  tableName: 'customer_credentials',
  timestamps: true,
});

module.exports = CustomerCredential;
