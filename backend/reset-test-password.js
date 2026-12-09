require('dotenv').config();

const argon2 = require('argon2');
const { CustomerCredential } = require('./src/models');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

rl.question('Enter a new password (minimum 12 characters): ', async (password) => {
  try {
    if (password.length < 12 || password.length > 128) {
      console.log('Password must contain 12-128 characters.');
      rl.close();
      process.exit(1);
    }

    const hash = await argon2.hash(password, {
      type: argon2.argon2id,
    });

    const [updated] = await CustomerCredential.update(
      {
        passwordHash: hash,
        passwordChangedAt: new Date(),
      },
      {
        where: { customerId: 1 },
      }
    );

    console.log(
      updated === 1
        ? 'Password updated successfully.'
        : 'No credential record was updated.'
    );

    rl.close();
    process.exit(0);
  } catch (error) {
    console.error('Error:', error.message);
    rl.close();
    process.exit(1);
  }
});
