export const mcpOAuthScope = 'mcp'

export function mcpResourceUrl(value: string | undefined) {
  try {
    const url = new URL(value?.trim() ?? '')
    const local = url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    if (!local && url.protocol !== 'https:') return null
    if (url.username || url.password || url.search || url.hash || url.pathname !== '/mcp') return null
    return url.href
  } catch {
    return null
  }
}
