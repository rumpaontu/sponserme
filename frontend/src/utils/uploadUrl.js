/**
 * Build a full URL for uploaded file paths.
 * Handles both old format (/uploads/...) and new format (/api/uploads/...).
 * @param {string} url - The stored URL path (e.g., "/uploads/x.png" or "/api/uploads/x.png")
 * @param {string} apiBase - The API base URL (e.g., "https://domain.com/api")
 */
export function getUploadUrl(url, apiBase) {
  if (!url) return null;
  if (url.startsWith('http')) return url;
  // Strip /api suffix from apiBase to get the root domain
  const base = apiBase ? apiBase.replace(/\/api\/?$/, '') : '';
  // Normalize path to always use /api/uploads
  const path = url.startsWith('/api/uploads') ? url : url.startsWith('/uploads') ? '/api' + url : '/api' + url;
  return `${base}${path}`;
}
