const crypto = require('crypto');
const argon2 = require('argon2');
const { Op } = require('sequelize');
const sequelize = require('../config/database');
const { CustomerOtp } = require('../models');

const OTP_EXPIRY_MINUTES = 5;
const MAX_OTP_ATTEMPTS = 5;

const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

// Generate OTP for a specific purpose
async function generateOtp(
  customerId,
  channel,
  destination,
  purpose = 'registration'
) {
  const allowedPurposes = [
    'registration',
    'password_reset',
    'email_change',
  ];

  if (!allowedPurposes.includes(purpose)) {
    throw new Error('Invalid OTP purpose.');
  }

  if (!['email', 'sms'].includes(channel)) {
    throw new Error('Invalid OTP channel.');
  }

  const transaction = await sequelize.transaction();

  try {
    const otp = crypto.randomInt(100000, 1000000).toString();

    const otpHash = await argon2.hash(otp, ARGON2_OPTIONS);

    const now = new Date();

    const expiresAt = new Date(
      now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000
    );

    // Invalidate previous OTPs for the same purpose and channel
    await CustomerOtp.update(
      { expiresAt: now },
      {
        where: {
          customerId,
          channel,
          purpose,
          verifiedAt: null,
          expiresAt: { [Op.gt]: now },
        },
        transaction,
      }
    );

    await CustomerOtp.create(
      {
        customerId,
        channel,
        purpose,
        destination,
        otpHash,
        expiresAt,
        attempts: 0,
        sentAt: now,
      },
      { transaction }
    );

    await transaction.commit();

    return {
      otp,
      expiresAt,
    };
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }

    throw error;
  }
}

// Verify OTP for a specific purpose
async function verifyOtp(
  customerId,
  channel,
  submittedOtp,
  purpose = 'registration'
) {
  const allowedPurposes = [
    'registration',
    'password_reset',
    'email_change',
  ];

  if (!allowedPurposes.includes(purpose)) {
    throw new Error('Invalid OTP purpose.');
  }

  if (!/^\d{6}$/.test(submittedOtp)) {
    return {
      success: false,
      message: 'Invalid OTP.',
    };
  }

  const transaction = await sequelize.transaction();

  try {
    const now = new Date();

    // Lock the OTP row during verification
    const record = await CustomerOtp.findOne({
      where: {
        customerId,
        channel,
        purpose,
        verifiedAt: null,
        expiresAt: { [Op.gt]: now },
        attempts: { [Op.lt]: MAX_OTP_ATTEMPTS },
      },
      order: [['createdAt', 'DESC']],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!record) {
      await transaction.rollback();

      return {
        success: false,
        message: 'OTP is invalid, expired or already used.',
      };
    }

    const isValid = await argon2.verify(
      record.otpHash,
      submittedOtp
    );

    if (!isValid) {
      await record.increment(
        'attempts',
        { by: 1, transaction }
      );

      await transaction.commit();

      return {
        success: false,
        message: 'Incorrect OTP.',
      };
    }

    // Mark OTP as used
    await record.update(
      { verifiedAt: now },
      { transaction }
    );

    await transaction.commit();

    return {
      success: true,
      message: 'OTP verified successfully.',
    };
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }

    throw error;
  }
}

module.exports = {
  generateOtp,
  verifyOtp,
};
