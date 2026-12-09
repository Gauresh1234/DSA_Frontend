const Customer = require('./Customer');
const CustomerCredential = require('./CustomerCredential');
const SecurityQuestion = require('./SecurityQuestion');
const CustomerSecurityAnswer = require('./CustomerSecurityAnswer');
const CustomerOtp = require('./CustomerOtp');

// Customer and credentials: one-to-one
Customer.hasOne(CustomerCredential, {
  foreignKey: 'customerId',
  onDelete: 'CASCADE',
});

CustomerCredential.belongsTo(Customer, {
  foreignKey: 'customerId',
});

// Customer and security answers: one-to-many
Customer.hasMany(CustomerSecurityAnswer, {
  foreignKey: 'customerId',
  onDelete: 'CASCADE',
});

CustomerSecurityAnswer.belongsTo(Customer, {
  foreignKey: 'customerId',
});

// Security question and answers: one-to-many
SecurityQuestion.hasMany(CustomerSecurityAnswer, {
  foreignKey: 'questionId',
});

CustomerSecurityAnswer.belongsTo(SecurityQuestion, {
  foreignKey: 'questionId',
});

Customer.hasMany(CustomerOtp, {
  foreignKey: 'customerId',
});

CustomerOtp.belongsTo(Customer, {
  foreignKey: 'customerId',
});

module.exports = {
  Customer,
  CustomerCredential,
  SecurityQuestion,
  CustomerSecurityAnswer,
  CustomerOtp,
};
