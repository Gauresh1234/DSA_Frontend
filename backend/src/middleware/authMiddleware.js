const { Customer, CustomerCredential } = require('../models');

async function requireAuth(req, res, next) {
  try {
    // 1. Check whether a session exists
    if (!req.session || !req.session.customerId) {
      return res.status(401).json({
        success: false,
        message: 'Please log in to continue.',
      });
    }

    // 2. Retrieve customer from database
    const customer = await Customer.findByPk(req.session.customerId);

    if (!customer) {
      return invalidateSession(req, res);
    }

    // 3. Check customer account status
    if (customer.status !== 'active') {
      return invalidateSession(req, res);
    }

    // 4. Retrieve customer credentials
    const credential = await CustomerCredential.findOne({
      where: {
        customerId: customer.id,
      },
      attributes: ['passwordChangedAt'],
    });

    if (!credential) {
      return invalidateSession(req, res);
    }

    // 5. Compare password change timestamps
    const sessionPasswordChangedAt = req.session.passwordChangedAt
      ? new Date(req.session.passwordChangedAt).getTime()
      : null;

    const databasePasswordChangedAt = credential.passwordChangedAt
      ? new Date(credential.passwordChangedAt).getTime()
      : null;

    if (
      sessionPasswordChangedAt !== databasePasswordChangedAt ||
      (sessionPasswordChangedAt !== null &&
        !Number.isFinite(sessionPasswordChangedAt))
    ) {
      return invalidateSession(req, res);
    }

    // 6. Authentication successful
    next();

  } catch (error) {
    console.error('Authentication middleware error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Unable to verify your session.',
    });
  }
}

// Destroy invalid sessions
function invalidateSession(req, res) {
  req.session.destroy((error) => {
    if (error) {
      console.error('Session destruction error:', error.message);
    }

    return res.status(401).json({
      success: false,
      message: 'Your session is no longer valid. Please log in again.',
    });
  });
}

module.exports = { requireAuth };
