const express = require('express');
const axios = require('axios');

const router = express.Router();
const MAX_MESSAGES = 12;
const MAX_MESSAGE_LENGTH = 1200;

router.post('/', async (req, res) => {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
        return res.status(503).json({ message: 'The SokoLink assistant is not configured yet.' });
    }

    const { messages } = req.body || {};
    if (
        !Array.isArray(messages) ||
        messages.length === 0 ||
        messages.length > MAX_MESSAGES ||
        messages[messages.length - 1]?.role !== 'user' ||
        messages.some((message) =>
            !message ||
            !['user', 'assistant'].includes(message.role) ||
            typeof message.content !== 'string' ||
            !message.content.trim() ||
            message.content.length > MAX_MESSAGE_LENGTH
        )
    ) {
        return res.status(400).json({ message: 'Please send a valid chat message.' });
    }

    try {
        const response = await axios.post(
            'https://openrouter.ai/api/v1/chat/completions',
            {
                model: process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini',
                messages: [
                    {
                        role: 'system',
                        content: 'You are SokoLink Assistant, a friendly and concise guide to SokoLink, a marketplace connecting local buyers and sellers. Help users understand discovering products, creating accounts, buying, selling, and using the marketplace. Do not claim to access live listings, account data, payments, or perform actions. When asked about account-specific issues or transactions, direct the user to sign in and use the relevant SokoLink dashboard or contact support. Be clear when you do not know something.'
                    },
                    ...messages.map(({ role, content }) => ({
                        role,
                        content: content.trim()
                    }))
                ]
            },
            {
                timeout: 30000,
                headers: {
                    Authorization: `Bearer ${apiKey}`,
                    'Content-Type': 'application/json',
                    'HTTP-Referer': process.env.FRONTEND_URL || 'http://localhost:5173',
                    'X-Title': 'SokoLink'
                }
            }
        );

        const answer = response.data?.choices?.[0]?.message?.content;
        if (typeof answer !== 'string' || !answer.trim()) {
            console.error('[Chat] OpenRouter returned no assistant message.');
            return res.status(502).json({ message: 'The assistant could not respond. Please try again.' });
        }

        return res.status(200).json({ reply: answer.trim() });
    } catch (error) {
        const status = error.response?.status;
        console.error(`[Chat] OpenRouter request failed${status ? ` with status ${status}` : ''}.`);
        return res.status(error.code === 'ECONNABORTED' ? 504 : 502).json({
            message: 'The assistant is temporarily unavailable. Please try again.'
        });
    }
});

module.exports = router;
