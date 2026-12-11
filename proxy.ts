import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { contentSecurityPolicy, STATIC_SECURITY_HEADERS } from "@/lib/security/headers";

// Paths reachable without a session. Everything else is protected (§6).
const PUBLIC = [/^\/sign-in/, /^\/auth\//, /^\/privacy$/, /^\/allow\/[0-9a-f]{48}$/, /^\/d\/[0-9a-f]{48}$/];
const DEV_ONLY = /^\/dev\//;

export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV !== "production";
  const csp = contentSecurityPolicy(nonce, process.env.NEXT_PUBLIC_SUPABASE_URL!, dev);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  let response = NextResponse.next({ request: { headers: requestHeaders } });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          for (const { name, value } of list) request.cookies.set(name, value);
          response = NextResponse.next({ request: { headers: requestHeaders } });
          for (const { name, value, options } of list) response.cookies.set(name, value, options);
        },
      },
    },
  );
  // getUser() verifies the token with the auth server and refreshes the session cookie.
  const { data } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC.some((p) => p.test(path)) || (dev && DEV_ONLY.test(path));
  if (!dev && DEV_ONLY.test(path)) {
    response = new NextResponse(null, { status: 404 });
  } else if (!data.user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.search = path === "/" ? "" : `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
    response = NextResponse.redirect(url);
  }

  response.headers.set("Content-Security-Policy", csp);
  for (const [k, v] of Object.entries(STATIC_SECURITY_HEADERS)) response.headers.set(k, v);
  // Health data must never be stored by a shared cache or the service worker.
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  // Static assets, icons, manifest and the service worker skip the proxy.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|manifest.webmanifest|sw.js|offline.html|.*\\.(?:svg|png|ico|woff2)$).*)"],
};
