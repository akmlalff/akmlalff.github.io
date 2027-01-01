(() => {
  const navigation = performance.getEntriesByType('navigation')[0]?.type
  if (navigation === 'back_forward') return

  // Home links carry their intent even when the browser omits the referrer.
  const url = new URL(location.href)
  const fromHomeLink = url.searchParams.get('via') === 'home'
  if (fromHomeLink) {
    url.searchParams.delete('via')
    if (url.searchParams.get('v') === 'cabin') url.searchParams.delete('v')
    history.replaceState(history.state, '', url)
  }
  const fromSite = document.referrer && new URL(document.referrer).origin === location.origin
  let visited = false
  try {
    visited = sessionStorage.getItem('4kamai-intro') === 'seen'
    sessionStorage.setItem('4kamai-intro', 'seen')
  } catch {
    // When storage is unavailable, use the referring page to identify Home clicks.
  }
  if (navigation !== 'reload' && (fromHomeLink || fromSite || visited)) return
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const root = document.documentElement
  const finish = () => root.classList.remove('show-intro')
  root.classList.add('show-intro')
  window.addEventListener('pagehide', finish, { once: true })
  document.addEventListener('keydown', finish, { once: true })
  document.addEventListener('pointerdown', finish, { once: true })
  document.addEventListener('animationend', event => {
    if (event.animationName === 'intro-reveal') finish()
  })
  setTimeout(finish, 5300)
})()
