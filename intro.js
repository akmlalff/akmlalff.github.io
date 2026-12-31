(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  try {
    if (sessionStorage.getItem('4kamai-intro')) return
    sessionStorage.setItem('4kamai-intro', 'seen')
  } catch {
    return
  }

  const root = document.documentElement
  const finish = () => root.classList.remove('show-intro')
  root.classList.add('show-intro')
  window.addEventListener('pagehide', finish, { once: true })
  document.addEventListener('keydown', finish, { once: true })
  document.addEventListener('pointerdown', finish, { once: true })
  document.addEventListener('animationend', event => {
    if (event.animationName === 'intro-reveal') finish()
  })
  setTimeout(finish, 5800)
})()
