// Small interactivity: nav toggle and form handling
document.addEventListener('DOMContentLoaded', function(){
  const navToggle = document.getElementById('nav-toggle');
  const navList = document.querySelector('.nav-list');
  if(navToggle){
    navToggle.addEventListener('click', () => {
      const shown = navList.style.display === 'flex';
      navList.style.display = shown ? 'none' : 'flex';
    });
  }

  // Form submit - placeholder behaviour
  const form = document.getElementById('contact-form');
  const result = document.getElementById('form-result');
  if(form){
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = Object.fromEntries(new FormData(form).entries());
      try {
        const res = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData),
        });
        const json = await res.json();
        if (res.ok) {
          result.textContent = json.message || 'Thanks!';
          form.reset();
        } else {
          result.textContent = json.error || 'Failed to send message.';
        }
      } catch (err) {
        result.textContent = 'Network error — could not send message.';
      }
    });
  }

  // Hero live message input / output
  const heroInput = document.getElementById('hero-message');
  const heroAdd = document.getElementById('hero-add');
  const heroClear = document.getElementById('hero-clear');
  const heroOutput = document.getElementById('hero-output');

  if (heroAdd && heroInput) {
    const userPrompts = document.getElementById('user-prompts');
    const claudeOutput = document.getElementById('claude-output');
    const gptOutput = document.getElementById('gpt-output');
    const geminiOutput = document.getElementById('gemini-output');
    const refineButton = document.getElementById('hero-refine');

    // Store current responses for refinement
    let currentResponses = {
      claude: '',
      gpt: '',
      gemini: '',
      originalPrompt: ''
    };

    const appendUserPrompt = (text) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      userPrompts.value = userPrompts.value 
        ? userPrompts.value + '\n\n🤔 You: ' + trimmed 
        : '� You: ' + trimmed;
    };

    const setClaudeOutput = (text) => {
      if (claudeOutput) claudeOutput.value = text;
    };

    const setGptOutput = (text) => {
      if (gptOutput) gptOutput.value = text;
    };

    // Call Claude API for left box
    const sendToClaude = async (text) => {
      try {
        const res = await fetch('/api/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: text }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Claude request failed');
        if (json.success && json.data) {
          appendMessageLocal(json.data, false);
        } else {
          throw new Error('Unexpected Claude response');
        }
      } catch (err) {
        appendMessageLocal(`Error: ${err.message}`, false);
      }
    };

    // Call GPT API for right box
    const sendToGpt = async (text) => {
      try {
        const res = await fetch('/api/gpt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: text }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'GPT request failed');
        if (json.success && json.data) {
          setGptOutput(json.data);
        } else {
          throw new Error('Unexpected GPT response');
        }
      } catch (err) {
        setGptOutput(`Error: ${err.message}`);
      }
    };

    heroAdd.addEventListener('click', async () => {
      const text = heroInput.value;
      if (!text.trim()) return;

      // Append the user's message
      appendUserPrompt(text);

      // Show loading indicators
      setClaudeOutput('Loading...');
      setGptOutput('Loading...');
      geminiOutput.value = 'Loading...';

      try {
        // ROUND 1: Get initial responses from all three AIs
        const [claudeRes1, gptRes1, geminiRes1] = await Promise.all([
          fetch('/api/ai', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: text }),
          }),
          fetch('/api/gpt', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: text }),
          }),
          fetch('/api/gemini', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: text }),
          })
        ]);

        const [claudeJson1, gptJson1, geminiJson1] = await Promise.all([
          claudeRes1.json(),
          gptRes1.json(),
          geminiRes1.json()
        ]);

        // Extract first round responses
        let claudeResponse1 = '';
        let gptResponse1 = '';
        let geminiResponse1 = '';

        if (claudeRes1.ok && claudeJson1.success && claudeJson1.data) {
          claudeResponse1 = claudeJson1.data;
        } else {
          claudeResponse1 = 'Error: ' + (claudeJson1.error || 'Claude request failed');
        }

        if (gptRes1.ok && gptJson1.success && gptJson1.data) {
          gptResponse1 = gptJson1.data;
        } else {
          gptResponse1 = 'Error: ' + (gptJson1.error || 'GPT request failed');
        }

        if (geminiRes1.ok && geminiJson1.success && geminiJson1.data) {
          geminiResponse1 = geminiJson1.data;
        } else {
          geminiResponse1 = 'Error: ' + (geminiJson1.error || 'Gemini request failed');
        }

        // ROUND 2: Compile the context and send to all AIs again
        const compiledPrompt = `Here is a prompt and three potential responses. Based on this context, provide an efficient response:

Original Prompt: ${text}

Response 1 (Claude): ${claudeResponse1}

Response 2 (GPT): ${gptResponse1}

Response 3 (Gemini): ${geminiResponse1}`;

        // Update loading indicators for round 2
        setClaudeOutput('Processing context...');
        setGptOutput('Processing context...');
        geminiOutput.value = 'Processing context...';

        const [claudeRes2, gptRes2, geminiRes2] = await Promise.all([
          fetch('/api/ai', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: compiledPrompt }),
          }),
          fetch('/api/gpt', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: compiledPrompt }),
          }),
          fetch('/api/gemini', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: compiledPrompt }),
          })
        ]);

        const [claudeJson2, gptJson2, geminiJson2] = await Promise.all([
          claudeRes2.json(),
          gptRes2.json(),
          geminiRes2.json()
        ]);

        // Display final (second round) responses
        if (claudeRes2.ok && claudeJson2.success && claudeJson2.data) {
          setClaudeOutput(claudeJson2.data);
          currentResponses.claude = claudeJson2.data;
        } else {
          setClaudeOutput('Error: ' + (claudeJson2.error || 'Claude request failed'));
          currentResponses.claude = 'Error: ' + (claudeJson2.error || 'Claude request failed');
        }

        if (gptRes2.ok && gptJson2.success && gptJson2.data) {
          setGptOutput(gptJson2.data);
          currentResponses.gpt = gptJson2.data;
        } else {
          setGptOutput('Error: ' + (gptJson2.error || 'GPT request failed'));
          currentResponses.gpt = 'Error: ' + (gptJson2.error || 'GPT request failed');
        }

        if (geminiRes2.ok && geminiJson2.success && geminiJson2.data) {
          geminiOutput.value = geminiJson2.data;
          currentResponses.gemini = geminiJson2.data;
        } else {
          geminiOutput.value = 'Error: ' + (geminiJson2.error || 'Gemini request failed');
          currentResponses.gemini = 'Error: ' + (geminiJson2.error || 'Gemini request failed');
        }

        // Store original prompt and show refine button
        currentResponses.originalPrompt = text;
        refineButton.style.display = 'inline-block';

      } catch (err) {
        setClaudeOutput(`Error: ${err.message}`);
        setGptOutput(`Error: ${err.message}`);
        geminiOutput.value = `Error: ${err.message}`;
      }

      heroInput.value = '';
      heroInput.focus();
    });

    // Refine further button - takes current responses and refines them
    refineButton.addEventListener('click', async () => {
      if (!currentResponses.originalPrompt) return;

      // Show loading indicators
      setClaudeOutput('Refining...');
      setGptOutput('Refining...');
      geminiOutput.value = 'Refining...';

      try {
        // Create refinement prompt with current responses
        const refinementPrompt = `Here is the original prompt and three responses that need further refinement. Analyze all three responses and provide an even more efficient, comprehensive, and accurate response:

Original Prompt: ${currentResponses.originalPrompt}

Current Response 1 (Claude): ${currentResponses.claude}

Current Response 2 (GPT): ${currentResponses.gpt}

Current Response 3 (Gemini): ${currentResponses.gemini}

Please provide a refined response that improves upon these answers.`;

        // Send refinement request to all three AIs
        const [claudeResRefine, gptResRefine, geminiResRefine] = await Promise.all([
          fetch('/api/ai', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: refinementPrompt }),
          }),
          fetch('/api/gpt', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: refinementPrompt }),
          }),
          fetch('/api/gemini', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: refinementPrompt }),
          })
        ]);

        const [claudeJsonRefine, gptJsonRefine, geminiJsonRefine] = await Promise.all([
          claudeResRefine.json(),
          gptResRefine.json(),
          geminiResRefine.json()
        ]);

        // Display refined responses and update current responses
        if (claudeResRefine.ok && claudeJsonRefine.success && claudeJsonRefine.data) {
          setClaudeOutput(claudeJsonRefine.data);
          currentResponses.claude = claudeJsonRefine.data;
        } else {
          setClaudeOutput('Error: ' + (claudeJsonRefine.error || 'Claude refinement failed'));
        }

        if (gptResRefine.ok && gptJsonRefine.success && gptJsonRefine.data) {
          setGptOutput(gptJsonRefine.data);
          currentResponses.gpt = gptJsonRefine.data;
        } else {
          setGptOutput('Error: ' + (gptJsonRefine.error || 'GPT refinement failed'));
        }

        if (geminiResRefine.ok && geminiJsonRefine.success && geminiJsonRefine.data) {
          geminiOutput.value = geminiJsonRefine.data;
          currentResponses.gemini = geminiJsonRefine.data;
        } else {
          geminiOutput.value = 'Error: ' + (geminiJsonRefine.error || 'Gemini refinement failed');
        }

      } catch (err) {
        setClaudeOutput(`Error: ${err.message}`);
        setGptOutput(`Error: ${err.message}`);
        geminiOutput.value = `Error: ${err.message}`;
      }
    });

    heroInput.addEventListener('keydown', (e) => {
      // Ctrl/Cmd+Enter to submit from the textarea
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        heroAdd.click();
      }
    });

    heroClear.addEventListener('click', () => {
      userPrompts.value = '';
      claudeOutput.value = '';
      gptOutput.value = '';
      geminiOutput.value = '';
      heroInput.value = '';
      refineButton.style.display = 'none';
      currentResponses = {
        claude: '',
        gpt: '',
        gemini: '',
        originalPrompt: ''
      };
      heroInput.focus();
    });
  }

  // Set year in footer
  const year = document.getElementById('year');
  if(year) year.textContent = new Date().getFullYear();
});
