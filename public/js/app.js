/* Entry point for showcase-specific browser enhancements. */
document.addEventListener('DOMContentLoaded', () => {
  const adminButton = document.getElementById('adminNavBtn');
  if (adminButton) {
    adminButton.title = 'Open the server admin route';
    adminButton.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      window.location.href = '/admin';
    });
  }
});
