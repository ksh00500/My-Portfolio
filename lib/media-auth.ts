import "server-only";
import { timingSafeEqual } from "node:crypto";
import { MediaError } from "./media-catalog";

export const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export function mediaFailure(error: unknown) {
  const safe = error instanceof MediaError ? error : new MediaError("미디어 저장소 또는 프로젝트 목록을 확인할 수 없습니다.", 503);
  return Response.json({ error: safe.message }, { status: safe.status, headers: privateHeaders });
}

// This is a server-to-server interface. Never accept browser requests, session
// cookies, database credentials, tokens in query strings, or an unset secret.
export function mediaAccess(req: Request) {
  const token = process.env.PORTFOLIO_MEDIA_TOKEN;
  if (!token || !/^[A-Za-z0-9_-]{43,128}$/.test(token))
    return mediaFailure(new MediaError("미디어 연동이 꺼져 있습니다.", 503));
  if (req.headers.has("origin") || req.headers.get("sec-fetch-site") === "cross-site")
    return mediaFailure(new MediaError("서버 간 요청만 허용됩니다.", 403));
  const auth = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + token);
  if (auth.length !== expected.length || !timingSafeEqual(auth, expected))
    return Response.json({ error: "미디어 인증이 필요합니다." },
      { status: 401, headers: { ...privateHeaders, "WWW-Authenticate": 'Bearer realm="portfolio-media"' } });
}
