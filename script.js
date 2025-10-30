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

  // Set year in footer
  const year = document.getElementById('year');
  if(year) year.textContent = new Date().getFullYear();
});
