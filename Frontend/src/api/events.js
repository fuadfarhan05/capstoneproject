// Talks to the FastAPI backend (see backend/README.md).
// Override the address with VITE_API_URL in Frontend/.env if it moves.
export const API_BASE_URL =
  import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000'

// Builds the shared provider and pagination query for event discovery requests.
function buildEventParams({ city, category, query, sort, page, size }) {
  const params = new URLSearchParams({
    source: 'all',
    page: String(page),
    size: String(size),
  })
  if (city) params.set('city', city)
  if (category) params.set('category', category)
  if (query) params.set('query', query)
  if (sort === 'date') params.set('sort', 'date')

  return params
}

// Requests one event collection and translates backend failures for the UI.
async function requestEventCollection(path, params, signal) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}?${params}`, { signal })
  } catch (err) {
    if (err.name === 'AbortError') throw err
    throw new Error(
      `Could not reach the events server at ${API_BASE_URL}. Is the backend running?`,
      { cause: err },
    )
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null)
    const detail = typeof body?.detail === 'string' ? body.detail : null
    throw new Error(detail ?? `Events request failed (${response.status})`)
  }

  return response.json()
}

// Fetches one event page and converts backend pagination names for React.
export async function fetchEvents(
  { city, category, query, sort, page = 0, size = 20 } = {},
  { signal } = {},
) {
  const params = buildEventParams({
    city,
    category,
    query,
    sort,
    page,
    size,
  })
  const data = await requestEventCollection('/api/events', params, signal)

  return {
    events: Array.isArray(data.events) ? data.events : [],
    page: data.page ?? page,
    size: data.size ?? size,
    totalPages: data.total_pages ?? null,
    totalElements: data.total_elements ?? null,
    hasNext: data.has_next ?? false,
    warnings: Array.isArray(data.warnings) ? data.warnings : [],
  }
}

// Fetches grouped cards while preserving event-level save and ticket actions.
export async function fetchEventGroups(
  { city, category, query, sort, page = 0, size = 20 } = {},
  { signal } = {},
) {
  const params = buildEventParams({
    city,
    category,
    query,
    sort,
    page,
    size,
  })
  const data = await requestEventCollection(
    '/api/event-groups',
    params,
    signal,
  )

  return {
    groups: Array.isArray(data.groups) ? data.groups : [],
    page: data.page ?? page,
    size: data.size ?? size,
    totalPages: data.total_pages ?? null,
    totalElements: data.total_elements ?? null,
    hasNext: data.has_next ?? false,
    warnings: Array.isArray(data.warnings) ? data.warnings : [],
  }
}
