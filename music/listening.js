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

function renderPlayback(current) {
  const status = document.getElementById('playback-check')
  if (!current?.checkedAt) {
    renderListening('current', [], 'Playback status unavailable.')
    return
  }
  const checked = new Date(current.checkedAt)
  status.textContent = 'Last checked ' + checked.toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
  })
  const remaining = Date.parse(current.endsAt) - Date.now()
  if (current.track && remaining > 0) {
    renderListening('current', [current.track])
    setTimeout(() => renderListening('current', [], 'Waiting for the next Spotify check.'), remaining)
  } else {
    renderListening('current', [], current.track ? 'Waiting for the next Spotify check.' : 'Nothing playing at the last check.')
  }
}

async function loadListening() {
  try {
    const response = await fetch('./listening.json', { cache: 'no-cache' })
    if (!response.ok) throw new Error('Unavailable')
    const data = await response.json()
    lists.forEach(id => renderListening(id, data[id]))
    renderPlayback(data.current)
  } catch {
    lists.forEach(id => renderListening(id, [], 'Listening data is temporarily unavailable.'))
    renderPlayback(null)
  }
}

loadListening()
