const express = require('express');
const { protect, authorize } = require('../Middleware/authMiddleware');
const { answerProductQuestion } = require('../Utils/ragAssistant');
const { answerAdminQuestion } = require('../Utils/adminAssistant');

const router = express.Router();

router.post('/chat', protect, authorize('buyer'), async (req, res) => {
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';

    if (!question || question.length > 1000) {
        return res.status(400).json({ message: 'Enter a question of 1,000 characters or fewer.' });
    }

    try {
        const result = await answerProductQuestion(question);
        return res.status(200).json(result);
    } catch (error) {
        if (error.code && error.code.startsWith('OPENROUTER_')) {
            console.error('Marketplace assistant OpenRouter request failed:', error.response?.status || error.code);
            return res.status(error.code === 'OPENROUTER_NOT_CONFIGURED' ? 503 : 502).json({
                message: error.code === 'OPENROUTER_NOT_CONFIGURED'
                    ? 'The marketplace assistant is not configured yet.'
                    : 'The marketplace assistant could not get a response. Please try again.'
            });
        }

        console.error('Marketplace assistant retrieval failed:', error.message);
        return res.status(503).json({
            message: 'The marketplace assistant could not search product listings. Please try again.'
        });
    }
});

router.post('/admin-chat', protect, authorize('admin'), async (req, res) => {
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';

    if (!question || question.length > 1000) {
        return res.status(400).json({ message: 'Enter a question of 1,000 characters or fewer.' });
    }

    try {
        const result = await answerAdminQuestion(question);
        return res.status(200).json(result);
    } catch (error) {
        if (error.code && error.code.startsWith('OPENROUTER_')) {
            console.error('Admin assistant OpenRouter request failed:', error.response?.status || error.code);
            return res.status(error.code === 'OPENROUTER_NOT_CONFIGURED' ? 503 : 502).json({
                message: error.code === 'OPENROUTER_NOT_CONFIGURED'
                    ? 'The admin assistant is not configured yet.'
                    : 'The admin assistant could not get a response. Please try again.'
            });
        }

        console.error('Admin assistant data retrieval failed:', error.message);
        return res.status(503).json({
            message: 'The admin assistant could not load marketplace records. Please try again.'
        });
    }
});

module.exports = router;
