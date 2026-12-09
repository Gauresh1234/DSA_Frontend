const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const SecurityQuestion = sequelize.define('SecurityQuestion', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  question: {
    type: DataTypes.STRING(255),
    allowNull: false,
    unique: true,
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
}, {
  tableName: 'security_questions',
  timestamps: true,
});

module.exports = SecurityQuestion;
