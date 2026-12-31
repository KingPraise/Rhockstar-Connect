/**
 * Rhockstar Connect Input Sanitization & Anti-XSS Utility (Native Parity)
 */

export function sanitizeText(input: unknown, maxLength = 5000): string {
  if (typeof input !== 'string') return '';

  return input
    .replace(/\0/g, '')
    .replace(/<[^>]*>?/gm, '')
    .replace(/javascript\s*:/gi, '')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeUrl(url: unknown): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  const safeProtocolRegex = /^(https?|mailto|tel):/i;
  if (safeProtocolRegex.test(trimmed)) {
    return trimmed;
  }

  return '';
}
