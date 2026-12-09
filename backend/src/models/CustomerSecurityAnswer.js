const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const CustomerSecurityAnswer = sequelize.define('CustomerSecurityAnswer', {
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
  questionId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'security_questions',
      key: 'id',
    },
  },
  answerHash: {
    type: DataTypes.STRING(255),
    allowNull: false,
  },
}, {
  tableName: 'customer_security_answers',
  timestamps: true,
  indexes: [
    {
      unique: true,
      fields: ['customerId', 'questionId'],
    },
  ],
});

module.exports = CustomerSecurityAnswer;
