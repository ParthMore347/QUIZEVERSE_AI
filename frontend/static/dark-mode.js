// Theme & Rail Persistence Logic for QuizVerse AI (Obsidian Dark Default + Seamless Light Mode)
(function applyInitialTheme() {
  const savedTheme = localStorage.getItem('quizverse-theme');
  // Default to obsidian dark unless user explicitly chose light
  const useDark = savedTheme ? savedTheme === 'dark' : true;
  if (useDark) {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
})();

document.addEventListener('DOMContentLoaded', () => {
  const toggleBtn = document.getElementById('darkModeToggle');
  const toggleBtnMobile = document.getElementById('darkModeToggleMobile');
  const sunIcon = document.getElementById('sunIcon');
  const moonIcon = document.getElementById('moonIcon');
  const themeLabel = document.getElementById('themeModeLabel');

  const savedTheme = localStorage.getItem('quizverse-theme');
  const initialDark = savedTheme ? savedTheme === 'dark' : true;

  if (initialDark) {
    enableDarkMode();
  } else {
    disableDarkMode();
  }

  // Restore desktop sidebar rail collapsed state if saved
  if (localStorage.getItem('quizverse-rail') === 'collapsed') {
    document.body.classList.add('rail-collapsed');
  }

  if (toggleBtn) {
    toggleBtn.addEventListener('click', toggleTheme);
  }
  if (toggleBtnMobile) {
    toggleBtnMobile.addEventListener('click', toggleTheme);
  }

  function toggleTheme() {
    if (document.body.classList.contains('dark')) {
      disableDarkMode();
    } else {
      enableDarkMode();
    }
  }

  function enableDarkMode() {
    document.documentElement.classList.add('dark');
    document.body.classList.add('dark');
    localStorage.setItem('quizverse-theme', 'dark');
    if (sunIcon) sunIcon.style.display = 'inline-block';
    if (moonIcon) moonIcon.style.display = 'none';
    if (themeLabel) themeLabel.textContent = 'CARBON';
  }

  function disableDarkMode() {
    document.documentElement.classList.remove('dark');
    document.body.classList.remove('dark');
    localStorage.setItem('quizverse-theme', 'light');
    if (sunIcon) sunIcon.style.display = 'none';
    if (moonIcon) moonIcon.style.display = 'inline-block';
    if (themeLabel) themeLabel.textContent = 'LIGHT';
  }
});
