require('dotenv').config();

const argon2 = require('argon2');
const readline = require('readline');
const { CustomerCredential } = require('./src/models');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

async function main() {
  try {
    const credential = await CustomerCredential.findOne({
      where: { customerId: 1 },
    });

    if (!credential) {
      console.log('Customer credentials not found.');
      return;
    }

    rl.question('Enter the password you are testing: ', async (password) => {
      const isValid = await argon2.verify(
        credential.passwordHash,
        password
      );

      console.log(
        isValid
          ? 'Password verification: MATCH'
          : 'Password verification: DOES NOT MATCH'
      );

      rl.close();
      process.exit(0);
    });
  } catch (error) {
    console.error('Verification error:', error.message);
    rl.close();
    process.exit(1);
  }
}

main();
