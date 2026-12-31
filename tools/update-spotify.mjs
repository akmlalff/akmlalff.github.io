import { readFile, writeFile } from 'node:fs/promises'

const path = 'music/listening.json'
const client_id = process.env.SPOTIFY_CLIENT_ID
const refresh_token = process.env.SPOTIFY_REFRESH_TOKEN

async function request(url, options) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(20000), redirect: 'error' })
  if (!response.ok) throw new Error('Spotify returned HTTP ' + response.status + ' for ' + new URL(url).pathname)
  if (response.status === 204) return null
  return response.json()
}

async function refresh() {
  if (!client_id || !refresh_token) throw new Error('Spotify credentials are missing.')
  const token = await request('https://accounts.spotify.com/api/token', {
    method: 'POST',
    body: new URLSearchParams({ client_id, refresh_token, grant_type: 'refresh_token' })
  })
  if (token.refresh_token && token.refresh_token !== refresh_token) {
    throw new Error('Spotify rotated the refresh token. Reconnect the app and update the Actions secret.')
  }
  if (!token.access_token) throw new Error('Spotify did not grant access.')
  return token.access_token
}

function item(value, type) {
  if (!value?.name || !/^[a-zA-Z0-9]{22}$/.test(value.id)) throw new Error('Invalid Spotify item.')
  return { name: value.name, url: 'https://open.spotify.com/' + type + '/' + value.id }
}

function track(value) {
  return { ...item(value, 'track'), artist: value.artists.map(artist => artist.name).join(', ') }
}

async function currentPlayback(get) {
  const playback = await get('player/currently-playing')
  const checkedAt = new Date()
  const current = { checkedAt: checkedAt.toISOString() }
  const song = playback?.item
  if (!playback?.is_playing || playback.currently_playing_type !== 'track' || !song?.id || song.is_local) {
    return current
  }
  const remaining = song.duration_ms - playback.progress_ms
  if (Number.isFinite(remaining) && remaining > 0) {
    current.track = track(song)
    current.duration = song.duration_ms
    current.endsAt = new Date(checkedAt.getTime() + remaining).toISOString()
  }
  return current
}

async function update() {
  const access = await refresh()
  const get = endpoint => request('https://api.spotify.com/v1/me/' + endpoint, {
    headers: { Authorization: 'Bearer ' + access }
  })
  const [history, artists, tracks, current] = await Promise.all([
    get('player/recently-played?limit=10'),
    get('top/artists?time_range=short_term&limit=10'),
    get('top/tracks?time_range=short_term&limit=10'),
    currentPlayback(get).catch(error => {
      console.warn('Current playback unavailable:', error.message)
      return null
    })
  ])
  const listening = {
    recent: history.items.filter(entry => entry.track?.id).map(entry => ({
      ...track(entry.track), played: new Date(entry.played_at).toISOString()
    })),
    artists: artists.items.map(value => item(value, 'artist')),
    tracks: tracks.items.map(track),
    current
  }
  const next = JSON.stringify(listening, null, 2) + '\n'
  if (next !== await readFile(path, 'utf8')) await writeFile(path, next)
  console.log('Recent tracks, top artists, top tracks:', listening.recent.length, listening.artists.length, listening.tracks.length)
  console.log('Now playing:', current ? (current.track ? 'playing' : 'idle') : 'unavailable')
}

update().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
