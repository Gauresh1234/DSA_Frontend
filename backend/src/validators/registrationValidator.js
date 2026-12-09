const { z } = require('zod');

const registrationSchema = z.object({
  firstName: z.string().trim().min(2).max(50),
  lastName: z.string().trim().min(2).max(50),

  email: z.string().trim().email().max(254),

  username: z.string()
    .trim()
    .min(4)
    .max(30)
    .regex(/^[a-zA-Z0-9_]+$/, 'Username can contain only letters, numbers and underscores'),

  phoneNumber: z.string()
    .trim()
    .regex(/^\+[1-9]\d{7,14}$/, 'Enter phone number with country code, such as +919876543210'),

  password: z.string()
    .min(12)
    .max(128),

  captchaId: z.string().uuid(),
  captchaAnswer: z.string().trim().min(1).max(10),

  securityAnswers: z.array(
    z.object({
      questionId: z.coerce.number().int().positive(),
      answer: z.string().trim().min(2).max(100),
    })
  ).length(3),
});

module.exports = { registrationSchema };
