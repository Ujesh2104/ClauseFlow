const API_BASE_URL = 'http://localhost:8080'

async function postAiEndpoint(id, endpoint) {
  if (id === null || id === undefined || String(id).trim() === '') {
    throw new Error('Contract ID is required for AI analysis.')
  }

  const response = await fetch(
    `${API_BASE_URL}/api/contracts/${encodeURIComponent(id)}/ai/${endpoint}`,
    {
      method: 'POST',
      credentials: 'include',
    }
  )

  if (!response.ok) {
    let detail = ''
    try {
      const contentType = response.headers.get('content-type') || ''
      if (contentType.includes('application/json')) {
        const body = await response.json()
        detail = body?.message || body?.detail || ''
      } else {
        detail = (await response.text()).trim()
      }
    } catch {
      // Ignore error body parse failures
    }

    if (response.status === 401) {
      throw new Error(detail || 'Authentication required (401). Please sign in to use AI analysis.')
    }
    if (response.status === 403) {
      throw new Error(detail || 'Access denied (403). You do not have permission to analyze this contract.')
    }
    if (response.status === 404) {
      throw new Error(detail || 'Contract not found on the backend (404).')
    }
    throw new Error(detail || `AI analysis request failed (${response.status}).`)
  }

  return response.json()
}

export function getContractSummary(id) {
  return postAiEndpoint(id, 'summary')
}

export function getContractRiskAnalysis(id) {
  return postAiEndpoint(id, 'risk-analysis')
}

export function getContractRedlines(id) {
  return postAiEndpoint(id, 'redline-suggestions')
}

export async function getPlainSpeakTranslations(id, refresh = false) {
  if (id === null || id === undefined || String(id).trim() === '') {
    throw new Error('Contract ID is required for PlainSpeak.')
  }

  const response = await fetch(
    `${API_BASE_URL}/api/contracts/${encodeURIComponent(id)}/plain-speak?refresh=${Boolean(refresh)}`,
    {
      method: 'POST',
      credentials: 'include',
    }
  )

  if (!response.ok) {
    let detail = ''
    try {
      const body = await response.json()
      detail = body?.message || body?.detail || ''
    } catch {
      // Ignore parse failures
    }
    throw new Error(detail || `PlainSpeak request failed (${response.status}).`)
  }

  return response.json()
}

export async function askContractQuestion(id, message, history = []) {
  if (id === null || id === undefined || String(id).trim() === '') {
    throw new Error('Contract ID is required for AskClause.')
  }

  let response
  try {
    response = await fetch(`${API_BASE_URL}/api/contracts/${encodeURIComponent(id)}/ask`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        history: Array.isArray(history) ? history : [],
      }),
    })
  } catch {
    throw new Error('Cannot reach the ClauseFlow backend at http://localhost:8080.')
  }

  if (!response.ok) {
    let detail = ''
    try {
      const contentType = response.headers.get('content-type') || ''
      if (contentType.includes('application/json')) {
        const body = await response.json()
        detail = body?.message || body?.detail || ''
      } else {
        detail = (await response.text()).trim()
      }
    } catch {
      // Ignore parse failures
    }

    if (response.status === 401) {
      throw new Error(detail || 'Authentication required (401). Please sign in.')
    }
    if (response.status === 403) {
      throw new Error(detail || 'Access denied (403).')
    }
    if (response.status === 404) {
      throw new Error(detail || 'Contract or AskClause endpoint not found (404). Restart Spring Boot if needed.')
    }
    throw new Error(detail || `AskClause request failed (${response.status}).`)
  }

  return response.json()
}

export async function getTailoredDocument(id) {
  if (id === null || id === undefined || String(id).trim() === '') {
    throw new Error('Contract ID is required.')
  }

  const response = await fetch(
    `${API_BASE_URL}/api/contracts/${encodeURIComponent(id)}/tailor-document`,
    {
      method: 'GET',
      credentials: 'include',
    }
  )

  if (!response.ok) {
    let detail = ''
    try {
      const body = await response.json()
      detail = body?.message || body?.detail || ''
    } catch {
      // Ignore parse failures
    }
    throw new Error(detail || `Could not load tailored document (${response.status}).`)
  }

  return response.json()
}

export async function tailorContractDocument(id, refresh = true) {
  if (id === null || id === undefined || String(id).trim() === '') {
    throw new Error('Contract ID is required for Contract Tailoring.')
  }

  const response = await fetch(
    `${API_BASE_URL}/api/contracts/${encodeURIComponent(id)}/tailor-document?refresh=${Boolean(refresh)}`,
    {
      method: 'POST',
      credentials: 'include',
    }
  )

  if (!response.ok) {
    let detail = ''
    try {
      const body = await response.json()
      detail = body?.message || body?.detail || ''
    } catch {
      // Ignore parse failures
    }
    if (response.status === 403) {
      throw new Error(detail || 'Only Legal and Admin users can tailor contracts.')
    }
    throw new Error(detail || `Contract tailoring request failed (${response.status}).`)
  }

  return response.json()
}
