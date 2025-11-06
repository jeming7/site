const express = require('express');
const path = require('path');
const fs = require('fs').promises;
const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));
const nodemailer = require('nodemailer');

// Load environment variables from .env when present (do NOT commit .env)
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'messages.json');

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static frontend files (index.html, styles.css, script.js)
app.use(express.static(__dirname));

async function readMessages() {
  try {
    const data = await fs.readFile(DATA_FILE, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    // If file doesn't exist or is invalid, return empty array
    return [];
  }
}

async function writeMessages(msgs) {
  await fs.writeFile(DATA_FILE, JSON.stringify(msgs, null, 2), 'utf8');
}

// Configure nodemailer transporter
function createEmailTransporter() {
  // Check if SendGrid API key is available (preferred for production)
  if (process.env.SENDGRID_API_KEY) {
    console.log('Using SendGrid for email delivery');
    return nodemailer.createTransport({
      host: 'smtp.sendgrid.net',
      port: 465,
      secure: true,
      auth: {
        user: 'apikey',
        pass: process.env.SENDGRID_API_KEY
      }
    });
  }

  // Fallback to SMTP email configuration
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.warn('Email not configured. Set SENDGRID_API_KEY or EMAIL_USER and EMAIL_PASS in .env to enable email notifications.');
    return null;
  }

  const emailService = process.env.EMAIL_SERVICE || 'gmail';

  // Yahoo requires specific configuration
  if (emailService.toLowerCase() === 'yahoo') {
    return nodemailer.createTransport({
      host: 'smtp.mail.yahoo.com',
      port: 587,
      secure: false, // use STARTTLS
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });
  }

  // For other services (Gmail, Outlook, etc.)
  return nodemailer.createTransport({
    service: emailService,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });
}

async function sendContactEmail(entry) {
  const transporter = createEmailTransporter();

  if (!transporter) {
    console.log('Email transporter not configured, skipping email notification');
    return { success: false, reason: 'not_configured' };
  }

  // Use SendGrid verified sender or fallback to EMAIL_USER
  const fromEmail = process.env.SENDGRID_FROM_EMAIL || process.env.EMAIL_USER;
  const toEmail = process.env.EMAIL_RECIPIENT || process.env.EMAIL_USER;

  const mailOptions = {
    from: fromEmail,
    to: toEmail,
    subject: `New Contact Form Submission from ${entry.name}`,
    html: `
      <h2>New Contact Form Submission</h2>
      <p><strong>Name:</strong> ${entry.name}</p>
      <p><strong>Email:</strong> ${entry.email}</p>
      <p><strong>Message:</strong></p>
      <p>${entry.message.replace(/\n/g, '<br>')}</p>
      <hr>
      <p><small>Submitted at: ${entry.createdAt}</small></p>
    `,
    replyTo: entry.email // Allow replying directly to the person who submitted
  };

  try {
    console.log('Attempting to send email to:', process.env.EMAIL_RECIPIENT || process.env.EMAIL_USER);
    const info = await transporter.sendMail(mailOptions);
    console.log('Email notification sent successfully:', info.messageId);
    return { success: true };
  } catch (err) {
    console.error('Failed to send email notification:', err);
    console.error('Error details:', {
      message: err.message,
      code: err.code,
      command: err.command
    });
    return { success: false, reason: err.message };
  }
}

app.post('/api/contact', async (req, res) => {
  const { name, email, message } = req.body || {};
  if (!name || !email || !message) {
    return res.status(400).json({ error: 'Missing required fields (name, email, message).' });
  }


  const entry = {
    id: Date.now(),
    name,
    email,
    message,
    createdAt: new Date().toISOString(),
  };

  try {
    const msgs = await readMessages();
    msgs.push(entry);
    await writeMessages(msgs);
    console.log('Saved message:', entry);

    // Send email notification asynchronously (don't block response)
    // Use a timeout to prevent hanging
    Promise.race([
      sendContactEmail(entry),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Email timeout')), 10000))
    ]).catch(err => {
      console.error('Email sending failed or timed out:', err.message);
    });

    return res.json({ success: true, message: 'Message received. Thanks!' });
  } catch (err) {
    console.error('Failed to save message', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// AI proxy endpoint: forwards the provided message to a Claude-compatible API.
// Note: you MUST set CLAUDE_API_KEY and CLAUDE_API_URL in your environment (or .env).
// Example .env:
// CLAUDE_API_KEY=sk-... (do NOT commit this file)
// CLAUDE_API_URL=https://api.anthropic.com/v1/complete
app.post('/api/ai', async (req, res) => {
  console.log('Received request:', req.body);
  
  const { message } = req.body || {};
  if (!message) {
    console.log('Missing message in request');
    return res.status(400).json({ error: 'Missing "message" in request body.' });
  }

  const apiKey = process.env.CLAUDE_API_KEY;
  const apiUrl = process.env.CLAUDE_API_URL;
  
  console.log('API URL:', apiUrl);
  console.log('API Key present:', !!apiKey);
  
  if (!apiKey || !apiUrl) {
    console.log('Missing API configuration');
    return res.status(500).json({ error: 'AI API not configured. Set CLAUDE_API_KEY and CLAUDE_API_URL.' });
  }

  try {
    // We're now using node-fetch, so this check is no longer needed

    const payload = {
      model: "claude-3-opus-20240229",
      system: "You are a helpful AI assistant focused on providing accurate, concise, and actionable insights. Prioritize clarity and practical value in your responses. Avoid unnecessary verbosity while ensuring completeness.",
      messages: [{
        role: "user",
        content: message
      }],
      max_tokens: 1000,
      temperature: 0.7
    };

    console.log('Sending request to Claude API...');
    console.log('Request payload:', JSON.stringify(payload, null, 2));
    
    console.log('API URL:', 'https://api.anthropic.com/v1/messages');
    console.log('Headers:', {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
      'anthropic-version': '2023-06-01'
    });
    
    console.log('Sending request to Anthropic API...');
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify(payload),
      agent: null, // Disable agent for direct connection
      timeout: 30000, // 30 second timeout
    });

    console.log('Response status:', r.status);
    const responseText = await r.text();
    console.log('Raw response:', responseText);

    if (!r.ok) {
      console.error('Claude API Error Status:', r.status);
      console.error('Claude API Error Response:', responseText);
      throw new Error(`API request failed: ${r.status} ${responseText}`);
    }

    const responseData = JSON.parse(responseText);
    console.log('Claude API Response:', responseData);
    
    if (responseData.content && responseData.content[0] && responseData.content[0].text) {
      return res.json({ success: true, data: responseData.content[0].text });
    } else if (responseData.error) {
      console.error('Claude API Error:', responseData.error);
      throw new Error(responseData.error.message || 'AI provider error');
    } else {
      throw new Error('Unexpected API response format');
    }

    // Extract the text content from Claude's response
    if (json.content && Array.isArray(json.content)) {
      const textContent = json.content
        .filter(item => item.type === 'text')
        .map(item => item.text)
        .join(' ');
      return res.json({ success: true, data: textContent });
    } else if (json.error) {
      console.error('Claude API Error:', json.error);
      return res.status(500).json({ error: json.error.message || 'AI provider error' });
    }
    
    return res.json({ success: true, data: JSON.stringify(json) });
  } catch (err) {
    console.error('AI proxy error', err);
    return res.status(500).json({ error: 'Failed to call AI provider' });
  }
});

// Simple endpoint to list saved messages (for local testing)
app.get('/api/messages', async (req, res) => {
  const msgs = await readMessages();
  res.json(msgs);
});

// Gemini endpoint: forwards the provided message to the Google AI Studio Gemini API
// Note: you MUST set GEMINI_API_KEY and GEMINI_API_URL in your environment (or .env)
app.post('/api/gemini', async (req, res) => {
  console.log('Received Gemini request:', req.body);
  
  const { message } = req.body || {};
  if (!message) {
    console.log('Missing message in request');
    return res.status(400).json({ error: 'Missing "message" in request body.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  
  if (!apiKey) {
    console.log('Missing API configuration');
    return res.status(500).json({ error: 'Gemini API not configured. Set GEMINI_API_KEY in environment.' });
  }

  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1/models/gemini-2.5-pro:generateContent?key=' + apiKey, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [{
          role: "user",
          parts: [{
            text: "System instruction: You are a helpful AI assistant focused on providing accurate, concise, and actionable insights. Prioritize clarity and practical value in your responses. Avoid unnecessary verbosity while ensuring completeness.\n\nUser query: " + message
          }]
        }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 2048
        }
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Gemini API Error:', response.status, errorText);
      throw new Error(`Gemini API request failed: ${response.status} ${errorText}`);
    }

    const data = await response.json();
    console.log('Gemini API Response:', JSON.stringify(data, null, 2));

    // Check for errors first
    if (data.error) {
      throw new Error(data.error.message || 'Gemini API error');
    }

    if (data.candidates && data.candidates.length > 0) {
      const candidate = data.candidates[0];

      // Check if content.parts exists and has text
      if (candidate.content && candidate.content.parts && candidate.content.parts.length > 0) {
        return res.json({
          success: true,
          data: candidate.content.parts[0].text
        });
      }

      // If parts is missing or empty, check finish reason
      if (candidate.finishReason === 'MAX_TOKENS') {
        return res.json({
          success: false,
          error: 'Gemini response was truncated due to MAX_TOKENS limit. The response may be incomplete.'
        });
      }

      // Other finish reasons (SAFETY, RECITATION, etc.)
      if (candidate.finishReason && candidate.finishReason !== 'STOP') {
        return res.json({
          success: false,
          error: `Gemini response stopped with reason: ${candidate.finishReason}`
        });
      }
    }

    // If we get here, the response format was unexpected
    console.error('Unexpected Gemini response format:', data);
    throw new Error('Unexpected Gemini API response format: ' + JSON.stringify(data));
  } catch (err) {
    console.error('Gemini API error:', err);
    return res.status(500).json({ error: err.message || 'Failed to call Gemini API' });
  }
});

// GPT endpoint: forwards the provided message to the OpenAI GPT API
// Note: you MUST set OPENAI_API_KEY in your environment (or .env)
app.post('/api/gpt', async (req, res) => {
  console.log('Received GPT request:', req.body);
  
  const { message } = req.body || {};
  if (!message) {
    console.log('Missing message in request');
    return res.status(400).json({ error: 'Missing "message" in request body.' });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  
  if (!apiKey) {
    console.log('Missing API configuration');
    return res.status(500).json({ error: 'GPT API not configured. Set OPENAI_API_KEY in environment.' });
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: "gpt-3.5-turbo",
        messages: [{
          role: "system",
          content: "You are a helpful AI assistant focused on providing accurate, concise, and actionable insights. Prioritize clarity and practical value in your responses. Avoid unnecessary verbosity while ensuring completeness."
        }, {
          role: "user",
          content: message
        }],
        max_tokens: 1000,
        temperature: 0.7
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('GPT API Error:', response.status, errorText);
      throw new Error(`GPT API request failed: ${response.status} ${errorText}`);
    }

    const data = await response.json();
    console.log('GPT API Response:', data);

    if (data.choices && data.choices[0] && data.choices[0].message) {
      return res.json({ 
        success: true, 
        data: data.choices[0].message.content 
      });
    } else {
      throw new Error('Unexpected GPT API response format');
    }
  } catch (err) {
    console.error('GPT API error:', err);
    return res.status(500).json({ error: err.message || 'Failed to call GPT API' });
  }
});

// Endpoint to list available Gemini models
app.get('/api/gemini/models', async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Gemini API not configured. Set GEMINI_API_KEY in environment.' });
  }

  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models?key=' + apiKey);
    const data = await response.json();
    console.log('Available Gemini models:', data);
    return res.json(data);
  } catch (err) {
    console.error('Error fetching Gemini models:', err);
    return res.status(500).json({ error: err.message });
  }
});

// Test endpoint to verify fetch functionality
app.get('/api/test', async (req, res) => {
  try {
    console.log('Testing fetch functionality...');
    const testUrl = 'https://httpbin.org/get';
    const response = await fetch(testUrl);
    const data = await response.json();
    console.log('Test fetch successful:', data);
    res.json({ success: true, message: 'Fetch is working' });
  } catch (error) {
    console.error('Test fetch failed:', error);
    res.status(500).json({ error: `Fetch test failed: ${error.message}` });
  }
});

// Test the environment configuration at startup
console.log('Checking environment configuration...');
console.log('API URL configured:', !!process.env.CLAUDE_API_URL);
console.log('API Key configured:', !!process.env.CLAUDE_API_KEY);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log('Testing fetch availability...');
  fetch('https://httpbin.org/get')
    .then(r => r.json())
    .then(() => console.log('Fetch is working correctly'))
    .catch(err => console.error('Fetch test failed:', err));
});
// End of server.js
