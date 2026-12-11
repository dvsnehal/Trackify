// Security headers (§6). The CSP is per-request because of the script nonce.
export function contentSecurityPolicy(nonce: string, supabaseUrl: string, dev: boolean): string {
  const ws = supabaseUrl.replace(/^http/, "ws");
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    // Inline style ATTRIBUTES are needed by the chart library and next/font. Documented exception
    // in docs/SECURITY.md. Scripts stay nonce-only.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    `connect-src 'self' ${supabaseUrl} ${ws}`,
    // The Confirm screen shows the original PDF beside the fields (panel review), from a signed
    // storage URL that expires in 5 minutes. Only our own Supabase origin may be framed.
    `frame-src ${supabaseUrl}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export const STATIC_SECURITY_HEADERS: Record<string, string> = {
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
};
