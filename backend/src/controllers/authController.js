const { loginSchema } = require('../validators/loginValidator');
const { loginCustomer } = require('../services/authService');
const { Customer } = require('../models');

async function login(req, res) {
  try {
    const validation = loginSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid username/email and password.',
      });
    }

    const { identifier, password } = validation.data;
    const { customer, passwordChangedAt } = await loginCustomer(identifier, password);

    req.session.regenerate((error) => {
      if (error) {
        return res.status(500).json({
          success: false,
          message: 'Unable to create a secure login session.',
        });
      }

      req.session.customerId = customer.id;
req.session.passwordChangedAt = passwordChangedAt;

      req.session.save((saveError) => {
        if (saveError) {
          return res.status(500).json({
            success: false,
            message: 'Unable to complete login.',
          });
        }

        return res.status(200).json({
          success: true,
          message: 'Login successful.',
          customer,
        });
      });
    });
  } catch (error) {
    const expectedErrors = [
      'Invalid login credentials.',
      'Your account is not active. Please contact support.',
    ];

    const expected = expectedErrors.includes(error.message);

    if (!expected) {
      console.error('Login error:', error.message);
    }

    return res.status(expected ? 401 : 500).json({
      success: false,
      message: expected
        ? error.message
        : 'Unable to complete login. Please try again.',
    });
  }
}

async function getMe(req, res) {
  try {
    const customer = await Customer.findByPk(req.session.customerId, {
      attributes: [
        'id',
        'firstName',
        'lastName',
        'email',
        'username',
        'phoneNumber',
        'status',
      ],
    });

    if (!customer || customer.status !== 'active') {
      return res.status(401).json({
        success: false,
        message: 'Your session is no longer valid. Please log in again.',
      });
    }

    return res.status(200).json({
      success: true,
      customer,
    });
  } catch (error) {
    console.error('Profile retrieval error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve customer profile.',
    });
  }
}

async function logout(req, res) {
  req.session.destroy((error) => {
    if (error) {
      console.error('Logout error:', error.message);

      return res.status(500).json({
        success: false,
        message: 'Unable to log out. Please try again.',
      });
    }

    res.clearCookie('finconnect.sid', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    });

    return res.status(200).json({
      success: true,
      message: 'Logout successful.',
    });
  });
}

module.exports = { login, getMe, logout };
