// Runs before the first paint, so a night-time page never flashes white.
// It is a separate file because the Content-Security-Policy blocks inline scripts.
;(() => {
  const night = matchMedia('(prefers-color-scheme: dark)')
  const apply = () => {
    const chosen = localStorage.getItem('flashcard.theme')
    document.documentElement.dataset.theme = chosen || (night.matches ? 'dark' : 'light')
  }
  const skin = localStorage.getItem('flashcard.skin')
  if (skin) document.documentElement.dataset.skin = skin
  apply()
  night.addEventListener('change', apply)
})()
