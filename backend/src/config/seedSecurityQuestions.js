require('dotenv').config();

const sequelize = require('./database');
const { SecurityQuestion } = require('../models');

const questions = [
  'What was the name of your first school?',
  'What was your childhood nickname?',
  'In which city were you born?',
  'What was the name of your first pet?',
  'What was your favourite childhood subject?',
  'What was the first concert you attended?',
];

async function seedQuestions() {
  try {
    await sequelize.authenticate();

    for (const question of questions) {
      await SecurityQuestion.findOrCreate({
        where: { question },
        defaults: { question, isActive: true },
      });
    }

    console.log('Security questions inserted successfully.');
  } catch (error) {
    console.error('Seeding failed:', error.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seedQuestions();
