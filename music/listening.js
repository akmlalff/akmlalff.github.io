const lists = ['recent', 'artists', 'tracks']

function renderListening(id, items, emptyMessage = 'No listening data yet.') {
  const list = document.getElementById(id)
  list.replaceChildren()
  if (!items?.length) {
    const empty = document.createElement('li')
    empty.className = 'empty muted'
    empty.textContent = emptyMessage
    list.append(empty)
    return
  }
  items.forEach((item, index) => {
    const row = document.createElement('li')
    if (id === 'artists' || id === 'tracks') {
      const rank = document.createElement('span')
      rank.className = 'rank'
      rank.textContent = index + 1
      row.append(rank)
    }
    const info = document.createElement('div')
    const title = document.createElement('a')
    title.textContent = item.name
    if (/^https:\/\/open\.spotify\.com\/(artist|track)\/[A-Za-z0-9]{22}$/.test(item.url)) {
      title.href = item.url
    }
    info.append(title)
    if (item.artist) {
      const artist = document.createElement('small')
      artist.className = 'muted'
      artist.textContent = item.artist
      info.append(artist)
    }
    row.append(info)
    if (id === 'recent') {
      const time = document.createElement('time')
      time.dateTime = item.played
      time.textContent = new Date(item.played).toLocaleString(undefined, {
        month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
      })
      row.append(time)
    }
    list.append(row)
  })
}

const liveEndpoint = 'https://4kamai-now-playing.akmalaliff.workers.dev/now-playing'
const element = id => document.getElementById(id)
let recent = []
let current
let selected = 0
let progressTimer
let refreshTimer

function clock(ms) {
  const seconds = Math.floor(ms / 1000)
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}

function showCover(url) {
  const cover = element('song-cover')
  if (!/^https:\/\/i\.scdn\.co\/image\/[a-zA-Z0-9]+$/.test(url)) {
    cover.hidden = true
    cover.removeAttribute('src')
    return
  }
  if (cover.src === url) return
  cover.hidden = true
  cover.onload = () => { cover.hidden = false }
  cover.onerror = () => { cover.hidden = true }
  cover.src = url
}

function showTrack() {
  clearInterval(progressTimer)
  const playing = !selected && current?.track && Date.now() < Date.parse(current.endsAt)
  const song = selected ? recent[selected - 1] : current?.track
  const heading = element('playback-heading')
  const label = selected ? 'Recent track' : song && !playing ? 'Last played' : 'Now playing'
  if (heading.textContent !== label) heading.textContent = label
  showCover(song?.cover)
  const title = element('song-title')
  const play = element('play')
  const name = song?.name || (current === undefined ? 'Checking Spotify…' : current ? 'Nothing playing' : 'Playback unavailable')
  if (title.textContent !== name) title.textContent = name
  title.title = name
  const artist = element('song-artist')
  if (artist.textContent !== (song?.artist || '')) artist.textContent = song?.artist || ''
  for (const link of [title, play]) {
    if (/^https:\/\/open\.spotify\.com\/track\/[A-Za-z0-9]{22}$/.test(song?.url)) {
      link.href = song.url
    } else {
      link.removeAttribute('href')
    }
  }
  play.setAttribute('aria-disabled', String(!play.hasAttribute('href')))
  element('previous').disabled = selected >= recent.length
  element('next').disabled = selected === 0
  const bar = document.querySelector('.player-progress')
  const times = document.querySelector('.player-times')
  bar.hidden = times.hidden = !playing || !current.duration
  if (!playing) return

  const end = Date.parse(current.endsAt)
  function tick() {
    const remaining = end - Date.now()
    if (remaining <= 0) {
      showTrack()
      return
    }
    if (!current.duration) return
    const position = Math.max(0, current.duration - remaining)
    bar.style.setProperty('--progress', position / current.duration * 100 + '%')
    element('elapsed').textContent = clock(position)
    element('duration').textContent = clock(current.duration)
  }
  progressTimer = setInterval(tick, 1000)
  tick()
}

element('previous').onclick = () => { selected++; showTrack() }
element('next').onclick = () => { selected--; showTrack() }

let checking = false
async function checkLive() {
  clearTimeout(refreshTimer)
  if (document.hidden || checking) return
  checking = true
  try {
    const response = await fetch(liveEndpoint, { cache: 'no-store', signal: AbortSignal.timeout(8000) })
    if (!response.ok) throw new Error('Unavailable')
    const data = await response.json()
    const previous = current?.track?.url
    current = data.playing ? {
      track: data,
      duration: data.duration,
      endsAt: new Date(data.checkedAt + data.duration - data.progress).toISOString()
    } : { track: lastPlayed(data) }
    if (data.playing && previous !== current.track?.url) selected = 0
    if (!selected) showTrack()
  } catch {
    current = current?.track ? { track: current.track } : null
    if (!selected) showTrack()
  }
  checking = false
  refreshTimer = setTimeout(checkLive, 5000)
}

function lastPlayed(data) {
  const previous = current?.track
  if (!data.url) return previous || recent[0]
  if (!data.played || !previous) return data
  const lastSeen = previous.checkedAt || Date.parse(previous.played)
  return lastSeen > Date.parse(data.played) ? previous : data
}

async function loadListening() {
  try {
    const response = await fetch('./listening.json', { cache: 'no-cache' })
    if (!response.ok) throw new Error('Unavailable')
    const data = await response.json()
    lists.forEach(id => renderListening(id, data[id]))
    recent = data.recent
    if (current && !current.track) current.track = recent[0]
  } catch {
    lists.forEach(id => renderListening(id, [], 'Listening data is temporarily unavailable.'))
  }
  showTrack()
}

loadListening()
checkLive()
document.addEventListener('visibilitychange', checkLive)
