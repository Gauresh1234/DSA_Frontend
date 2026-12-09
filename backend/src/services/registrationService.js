const argon2 = require('argon2');
const { Op } = require('sequelize');
const sequelize = require('../config/database');

const {
  Customer,
  CustomerCredential,
  SecurityQuestion,
  CustomerSecurityAnswer,
} = require('../models');

async function registerCustomer(data) {
  const {
    firstName,
    lastName,
    email,
    username,
    phoneNumber,
    password,
    securityAnswers,
  } = data;

  const transaction = await sequelize.transaction();

  try {
    // Normalize customer details
    const normalizedData = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim().toLowerCase(),
      username: username.trim().toLowerCase(),
      phoneNumber: phoneNumber.trim(),
    };

    // Check whether email, username or phone already exists
    const existingCustomer = await Customer.findOne({
      where: {
        [Op.or]: [
          { email: normalizedData.email },
          { username: normalizedData.username },
          { phoneNumber: normalizedData.phoneNumber },
        ],
      },
      transaction,
    });

    if (existingCustomer) {
      throw new Error(
        'Email, username or phone number already registered.'
      );
    }

    // Require exactly three different security questions
    if (
      !Array.isArray(securityAnswers) ||
      securityAnswers.length !== 3 ||
      new Set(securityAnswers.map(item => Number(item.questionId))).size !== 3
    ) {
      throw new Error('Select exactly three different security questions.');
    }

    // Validate selected questions
    const questionIds = securityAnswers.map(item => Number(item.questionId));

    const questions = await SecurityQuestion.findAll({
      where: {
        id: questionIds,
        isActive: true,
      },
      transaction,
    });

    if (questions.length !== 3) {
      throw new Error('One or more selected security questions are invalid.');
    }

    // Hash password using Argon2id
    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });

    // Create customer profile
    const customer = await Customer.create({
      ...normalizedData,
      status: 'pending',
    }, { transaction });

    // Create password credentials
    await CustomerCredential.create({
      customerId: customer.id,
      passwordHash,
      passwordChangedAt: new Date(),
    }, { transaction });

    // Hash security answers
    const answerRecords = await Promise.all(
      securityAnswers.map(async item => ({
        customerId: customer.id,
        questionId: Number(item.questionId),
        answerHash: await argon2.hash(
          item.answer.trim().normalize('NFKC').toLowerCase(),
          {
            type: argon2.argon2id,
            memoryCost: 19456,
            timeCost: 2,
            parallelism: 1,
          }
        ),
      }))
    );

    await CustomerSecurityAnswer.bulkCreate(answerRecords, {
      transaction,
    });

    await transaction.commit();

    return {
      customerId: customer.id,
      message: 'Registration completed. OTP verification is required.',
    };

  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }

    throw error;
  }
}

module.exports = { registerCustomer };
