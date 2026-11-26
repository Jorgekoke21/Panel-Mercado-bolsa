import { NextResponse, type NextRequest } from "next/server";
import { parseTickerParam } from "@/lib/ticker";

export function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  const [root, company, segment, ...subpath] = url.pathname.split("/");
  if (!segment) return;
  const parsed = parseTickerParam(segment);
  const ticker = parsed === "PSKY" ? "SKYD" : parsed;
  if (!ticker || encodeURIComponent(ticker) === segment) return;

  url.pathname = [root, company, encodeURIComponent(ticker), ...subpath].join("/");
  return NextResponse.redirect(url);
}

export const config = { matcher: "/company/:path*" };
