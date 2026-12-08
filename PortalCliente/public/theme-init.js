(() => {
  let preference = null;
  try {
    preference = window.localStorage.getItem('neritech-portal-theme');
  } catch { /* A preferência do sistema continua disponível. */ }
  const systemPreference = window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme =
    preference === 'light' || preference === 'dark' ? preference : systemPreference;
})();
