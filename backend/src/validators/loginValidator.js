const { z } = require('zod');

const loginSchema = z.object({
  identifier: z.string().trim().min(3).max(254),
  password: z.string().min(1).max(128),
});

module.exports = { loginSchema };
