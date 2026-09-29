/**
 * Build a full URL for uploaded file paths.
 * Handles: /api/files/... (object storage), /api/uploads/... (legacy local), /uploads/...
 * @param {string} url - The stored URL path
 * @param {string} apiBase - The API base URL (e.g., "https://domain.com/api")
 */
export function getUploadUrl(url, apiBase) {
  if (!url) return null;
  if (url.startsWith('http')) return url;
  const base = apiBase ? apiBase.replace(/\/api\/?$/, '') : '';
  // /api/files/... or /api/uploads/... — already has /api prefix
  if (url.startsWith('/api/')) return `${base}${url}`;
  // /uploads/... legacy path
  if (url.startsWith('/uploads')) return `${base}/api${url}`;
  return `${base}/api${url}`;
}
