import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Target of the link in the sign-in email.
export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  // relative redirects: stay on whatever host the browser used
  const go = (path: string) => new NextResponse(null, { status: 303, headers: { Location: path } });
  if (tokenHash) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "email" });
    if (!error) return go("/");
  }
  return go("/sign-in?expired=1");
}
