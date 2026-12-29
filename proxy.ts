import { NextResponse, type NextRequest } from "next/server";

// The root layout is shared with /admin and is outside the [lang] segment.
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-portfolio-lang", request.nextUrl.pathname.split("/")[1] === "en" ? "en" : "ko");
  return NextResponse.next({request: {headers}});
}
export const config = {matcher: ["/ko/:path*", "/en/:path*"]};
