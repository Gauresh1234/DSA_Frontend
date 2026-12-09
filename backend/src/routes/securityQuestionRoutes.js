const express = require('express');
const router = express.Router();

const { SecurityQuestion } = require('../models');

// Get all active security questions
router.get('/', async (req, res) => {
  try {
    const questions = await SecurityQuestion.findAll({
      where: { isActive: true },
      attributes: ['id', 'question'],
      order: [['id', 'ASC']],
    });

    return res.status(200).json({
      success: true,
      questions,
    });
  } catch (error) {
    console.error('Security questions error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve security questions.',
    });
  }
});

module.exports = router;
