const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:3001'

export const replacementIdentity = import.meta.env.VITE_CROSSWORLD_IDENTITY_AUTHORITY === 'replacement'
export const identityOrigin = 'https://account.crossworldcreative.com'

export function getSession() {
  return request('/auth/session')
}

export function logoutSession() {
  return request('/auth/session/logout', { method: 'POST' })
}

export async function request(path, options = {}, retry = true) {
  const identityPath = path.startsWith('/auth/') || path === '/users/me'
  const base = replacementIdentity && identityPath ? identityOrigin : API_BASE_URL
  const response = await fetch(`${base}${path}`, {
    ...(replacementIdentity && identityPath ? { credentials: 'include' } : {}),
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  })

  if (replacementIdentity && retry && options.headers?.Authorization && response.status === 401) {
    const session = await getSession()
    return request(path, { ...options, headers: { ...options.headers, Authorization: `Bearer ${session.token}` } }, false)
  }
  const isJson = response.headers.get('content-type')?.includes('application/json')
  const payload = isJson ? await response.json() : null

  if (!response.ok) {
    const message = payload?.message ?? 'Request failed'
    throw Object.assign(new Error(message), { status: response.status, code:payload?.code,fieldPath:payload?.fieldPath,currentRevision:payload?.currentRevision,details:payload?.details })
  }

  return payload
}

export function signUp(credentials) {
  return request('/auth/signup', {
    method: 'POST',
    body: JSON.stringify(credentials),
  })
}

export function signIn(credentials) {
  return request('/auth/signin', {
    method: 'POST',
    body: JSON.stringify(credentials),
  })
}

export function getCurrentUser(token) {
  return request('/users/me', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
}

export function getUserSettings(token) {
  return request('/auth/users/me/settings', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
}

export function updateUserSettings(token, settings) {
  return request('/auth/users/me/settings', {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(settings),
  })
}

export function getCharacters(token) {
  return request('/archipelago/characters', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
}

export function getArchipelagoSystemBlueprint(token) {
  return request('/archipelago/system/blueprint', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
}

export function getCharacterRules(token, signal) {
  return request('/archipelago/system/character-rules?version=SA-CHAR-1', {
    signal,
    headers: { Authorization: `Bearer ${token}` },
  })
}

export function getCharacterById(token, characterId) {
  return request(`/archipelago/characters/${characterId}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
}

export function createCharacter(token, character) {
  return request('/archipelago/characters', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(character),
  })
}

export function updateCharacter(token, characterId, character) {
  return request(`/archipelago/characters/${characterId}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(character),
  })
}

export function deleteCharacter(token, characterId) {
  return request(`/archipelago/characters/${characterId}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
}
