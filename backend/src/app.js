const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const SequelizeStoreFactory = require('connect-session-sequelize');
const { csrfSync } = require('csrf-sync');

const sequelize = require('./config/database');

const captchaRoutes = require('./routes/captchaRoutes');
const securityQuestionRoutes = require('./routes/securityQuestionRoutes');
const registrationRoutes = require('./routes/registrationRoutes');
const otpRoutes = require('./routes/otpRoutes');
const authRoutes = require('./routes/authRoutes');
const enquiryRoutes = require('./routes/enquiryRoutes');

const app = express();

// Security headers
app.use(helmet());

// CORS configuration
const defaultFrontendOrigins = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174',
];
const allowedFrontendOrigins = new Set(
  (process.env.CORS_ORIGINS || defaultFrontendOrigins.join(','))
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean)
);
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedFrontendOrigins.has(origin)) return callback(null, true);
    return callback(new Error(`CORS origin is not allowed: ${origin}`));
  },
  credentials: true,
}));

// Request parsing
app.use(express.json({ limit: '8mb' }));
app.use(express.urlencoded({
  extended: false,
  limit: '10kb',
}));

app.use(cookieParser());

// Database-backed session storage
const SequelizeStore = SequelizeStoreFactory(session.Store);

const sessionStore = new SequelizeStore({
  db: sequelize,
  tableName: 'finconnect_sessions',
  checkExpirationInterval: 15 * 60 * 1000,
  expiration: 24 * 60 * 60 * 1000,
});

// Session configuration
app.use(session({
  name: 'finconnect.sid',
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  store: sessionStore,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 24 * 60 * 60 * 1000,
  },
}))

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again later.',
  },
});

app.use('/api', apiLimiter);

// CSRF configuration
const {
  generateToken,
  csrfSynchronisedProtection,
} = csrfSync();

// Generate CSRF token
// This endpoint must be registered before CSRF protection.
app.get('/api/csrf-token', (req, res) => {
  return res.status(200).json({
    success: true,
    csrfToken: generateToken(req),
  });
});

// Apply CSRF protection to subsequent routes.
// GET, HEAD and OPTIONS are ignored by csrf-sync by default.
app.use(csrfSynchronisedProtection);

// CAPTCHA routes
app.use('/api/captcha', captchaRoutes);

// Security question routes
app.use('/api/security-questions', securityQuestionRoutes);

// Customer registration
app.use('/api/register', registrationRoutes);

// OTP routes
app.use('/api/otp', otpRoutes);

// Login rate limiter
app.use('/api/auth/login', loginLimiter);

// Authentication routes
app.use('/api/auth', authRoutes);

// Customer loan enquiries
app.use('/api/enquiries', enquiryRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'FinConnect API is running',
    timestamp: new Date().toISOString(),
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
  });
});

// Central error handler
app.use((err, req, res, next) => {

  if (err.code === 'EBADCSRFTOKEN') {
    return res.status(403).json({
      success: false,
      message: 'Invalid or missing CSRF token.',
    });
  }

  console.error('API Error:', err.message);

  return res.status(err.status || 500).json({
    success: false,
    message: 'Something went wrong. Please try again.',
  });
});

module.exports = { app, sessionStore };
