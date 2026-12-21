// Runs in the page head, before anything is drawn: marks that JavaScript is
// on and applies a day or night choice made earlier, so nothing flashes.
(function () {
  var root = document.documentElement;
  root.classList.add('js');
  try {
    var theme = localStorage.getItem('dod-theme');
    if (theme === 'dark' || theme === 'light') root.setAttribute('data-theme', theme);
  } catch (e) {
    // Storage blocked: the system setting applies.
  }
})();
