const express = require('express');
const path = require('path');
const fs = require('fs').promises;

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
    return res.json({ success: true, message: 'Message received. Thanks!' });
  } catch (err) {
    console.error('Failed to save message', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Simple endpoint to list saved messages (for local testing)
app.get('/api/messages', async (req, res) => {
  const msgs = await readMessages();
  res.json(msgs);
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
