const argon2 = require('argon2');
const { Op } = require('sequelize');

const {
  Customer,
  CustomerCredential,
} = require('../models');

async function loginCustomer(identifier, password) {
  const normalizedIdentifier = identifier.trim().toLowerCase();

  const customer = await Customer.findOne({
    where: {
      [Op.or]: [
        { email: normalizedIdentifier },
        { username: normalizedIdentifier },
      ],
    },
  });

  if (!customer) {
    throw new Error('Invalid login credentials.');
  }

  if (customer.status !== 'active') {
    throw new Error('Your account is not active. Please contact support.');
  }

  const credential = await CustomerCredential.findOne({
    where: { customerId: customer.id },
  });

  if (!credential) {
    throw new Error('Invalid login credentials.');
  }

  const passwordValid = await argon2.verify(
    credential.passwordHash,
    password
  );

  if (!passwordValid) {
    throw new Error('Invalid login credentials.');
  }

  return {
    customer: {
      id: customer.id,
      firstName: customer.firstName,
      lastName: customer.lastName,
      email: customer.email,
      username: customer.username,
      status: customer.status,
    },
    passwordChangedAt: credential.passwordChangedAt
      ? new Date(credential.passwordChangedAt).toISOString()
      : null,
  };
}

module.exports = { loginCustomer };
