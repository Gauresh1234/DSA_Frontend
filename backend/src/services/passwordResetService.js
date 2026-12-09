const argon2 = require('argon2');
const { Op } = require('sequelize');

const sequelize = require('../config/database');

const {
  Customer,
  CustomerCredential,
  CustomerOtp,
} = require('../models');

const OTP_MAX_ATTEMPTS = 5;

const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

// Find an active customer using their registered email.
async function requestPasswordReset(email) {
  const normalizedEmail = email.trim().toLowerCase();

  const customer = await Customer.findOne({
    where: {
      email: normalizedEmail,
      status: 'active',
    },
    attributes: ['id', 'email'],
  });

  if (!customer) {
    return null;
  }

  // Internal backend data only. Never return this directly to the browser.
  return {
    customerId: customer.id,
    email: customer.email,
  };
}

// Verify a password-reset OTP and return an internal reset reference.
async function verifyPasswordResetOtp(email, submittedOtp) {
  const normalizedEmail = email.trim().toLowerCase();

  if (!/^\d{6}$/.test(submittedOtp)) {
    return {
      success: false,
      message: 'Invalid or expired verification code.',
    };
  }

  const transaction = await sequelize.transaction();

  try {
    const now = new Date();

    const customer = await Customer.findOne({
      where: {
        email: normalizedEmail,
        status: 'active',
      },
      attributes: ['id', 'email'],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!customer) {
      await transaction.rollback();

      return {
        success: false,
        message: 'Invalid or expired verification code.',
      };
    }

    const otpRecord = await CustomerOtp.findOne({
      where: {
        customerId: customer.id,
        channel: 'email',
        purpose: 'password_reset',
        destination: customer.email,
        verifiedAt: null,
        expiresAt: { [Op.gt]: now },
        attempts: { [Op.lt]: OTP_MAX_ATTEMPTS },
      },
      order: [['createdAt', 'DESC']],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!otpRecord) {
      await transaction.rollback();

      return {
        success: false,
        message: 'Invalid or expired verification code.',
      };
    }

    const isValid = await argon2.verify(
      otpRecord.otpHash,
      submittedOtp
    );

    if (!isValid) {
      await otpRecord.increment(
        'attempts',
        { by: 1, transaction }
      );

      await transaction.commit();

      return {
        success: false,
        message: 'Invalid or expired verification code.',
      };
    }

    await otpRecord.update(
      { verifiedAt: now },
      { transaction }
    );

    await transaction.commit();

    // These values must remain server-side.
    return {
      success: true,
      customerId: customer.id,
      otpRecordId: otpRecord.id,
      expiresAt: otpRecord.expiresAt,
    };

  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }

    throw error;
  }
}

// Complete a password reset using a server-controlled reset reference.
async function updatePassword(customerId, otpRecordId, newPassword) {
  const passwordHash = await argon2.hash(
    newPassword,
    ARGON2_OPTIONS
  );

  const transaction = await sequelize.transaction();

  try {
    const now = new Date();

    const customer = await Customer.findByPk(customerId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!customer || customer.status !== 'active') {
      throw new Error('Password reset could not be completed.');
    }

    const otpRecord = await CustomerOtp.findOne({
      where: {
        id: otpRecordId,
        customerId: customer.id,
        channel: 'email',
        purpose: 'password_reset',
        destination: customer.email,
        verifiedAt: { [Op.ne]: null },
        expiresAt: { [Op.gt]: now },
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!otpRecord) {
      throw new Error('Password reset could not be completed.');
    }

    const credential = await CustomerCredential.findOne({
      where: {
        customerId: customer.id,
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!credential) {
      throw new Error('Password reset could not be completed.');
    }

    await credential.update(
      {
        passwordHash,
        passwordChangedAt: now,
      },
      { transaction }
    );

    // Consume this OTP and invalidate other outstanding reset OTPs.
    await CustomerOtp.update(
      { expiresAt: now },
      {
        where: {
          customerId: customer.id,
          purpose: 'password_reset',
          channel: 'email',
          id: { [Op.ne]: otpRecord.id },
          expiresAt: { [Op.gt]: now },
        },
        transaction,
      }
    );

    await otpRecord.update(
      { expiresAt: now },
      { transaction }
    );

    await transaction.commit();

    return {
      success: true,
    };

  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }

    throw error;
  }
}

module.exports = {
  requestPasswordReset,
  verifyPasswordResetOtp,
  updatePassword,
};
