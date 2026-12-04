const axios = require('axios');
require('dotenv').config();

const generateToken = async (req, res, next) => {
const consumerKey = process.env.MPESA_CONSUMER_KEY;
const consumerSecret = process.env.MPESA_CONSUMER_SECRET;

if (!consumerKey || !consumerSecret) {
return res.status(500).json({ error: 'M-Pesa API credentials are not configured on the server.' });
}

// Create base64 encoded string from key and secret
const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');

try {
const response = await axios.get(
'https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials',
{
headers: {
Authorization: `Basic ${auth}`,
},
}

);
// Attach token to the request object
if (!response.data?.access_token) {
console.error('M-Pesa OAuth response did not include an access token.');
return res.status(502).json({ error: 'Safaricom did not return an access token. Check the Daraja sandbox credentials.' });
}

req.mpesaToken = response.data.access_token;
next();
} catch (error) {
console.error("Token error:", error.response?.data || error.message);
const details = error.response?.data;
const message = details?.error_description
|| details?.errorMessage
|| details?.message
|| 'Could not authenticate with Safaricom. Check the Daraja sandbox consumer key and secret.';
res.status(error.response?.status === 401 ? 502 : 500).json({ error: message });
}
};

module.exports = { generateToken };