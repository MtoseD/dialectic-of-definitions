// Settings that hold for the whole site.

export const SITE = {
  origin: 'https://dialectic-of-definitions.com',
  host: 'dialectic-of-definitions.com',
  author: { family: 'Dätwyler', given: 'Mike', full: 'Mike Dätwyler' },
  license: 'CC BY 4.0',
  // Addresses of the method page; terms may not use them.
  methodSlug: { de: 'methode', en: 'method' },
  previewImage: { path: '/assets/img/preview.png', width: 1200, height: 630 },
};

// The same policy is sent as a header from .htaccess and, where a meta tag
// allows it, repeated in every page (frame-ancestors only works as a header).
export const CSP = {
  'default-src': "'none'",
  'script-src': "'self'",
  'style-src': "'self'",
  'img-src': "'self'",
  'font-src': "'self'",
  'connect-src': "'self'",
  'base-uri': "'none'",
  'form-action': "'none'",
  'frame-ancestors': "'none'",
};

export function cspString({ meta = false } = {}) {
  return Object.entries(CSP)
    .filter(([key]) => !(meta && key === 'frame-ancestors'))
    .map(([key, value]) => `${key} ${value}`)
    .join('; ');
}

export const SECURITY_HEADERS = {
  'Content-Security-Policy': cspString(),
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

// Size limits of the Infomaniak Starter plan.
export const SIZE = { warn: 8 * 1024 * 1024, max: 10 * 1024 * 1024 };
