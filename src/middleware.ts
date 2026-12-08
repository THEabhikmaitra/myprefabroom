import { NextRequest, NextResponse } from "next/server";
import { cleanCountryIso, resolveHreflangCodeForLocation } from "@/lib/seoEngine/hreflang";

const NOINDEX_PREFIXES = ["/admin", "/api", "/profile", "/auth", "/offline"];
const AGENT_MARKDOWN_PREFIXES = ["/guides", "/prefab-rooms", "/designs", "/about"];

function edgeSlugify(raw: string): string {
  return decodeURIComponent(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function middleware(req: NextRequest) {
  const cfVisitor = req.headers.get("cf-visitor") || "";
  const hostHeader = (req.headers.get("host") || "").split(":")[0].toLowerCase();
  if (
    (hostHeader === "myprefabroom.com" || hostHeader === "www.myprefabroom.com") &&
    /"scheme"\s*:\s*"http"/i.test(cfVisitor)
  ) {
    const httpsTarget = new URL(
      `https://myprefabroom.com${req.nextUrl.pathname}${req.nextUrl.search}`
    );
    return NextResponse.redirect(httpsTarget, 301);
  }

  const { pathname, searchParams } = req.nextUrl;

  // 301 canonicalization of legacy crawl-wasting query-param URLs into clean paths / hash state
  if (pathname === "/" && searchParams.has("location")) {
    const redir = req.nextUrl.clone();
    const locVal = (searchParams.get("location") || "").trim();
    redir.searchParams.delete("location");
    if (locVal) redir.hash = `location=${encodeURIComponent(locVal)}`;
    return NextResponse.redirect(redir, 301);
  }

  if (
    pathname === "/vendor" &&
    (searchParams.has("country") || searchParams.has("state") || searchParams.has("city") || searchParams.has("cityName"))
  ) {
    const redir = req.nextUrl.clone();
    const hashParams = new URLSearchParams();
    for (const k of ["country", "state", "city", "cityName"] as const) {
      const val = searchParams.get(k);
      if (val) hashParams.set(k, val);
      redir.searchParams.delete(k);
    }
    const qs = hashParams.toString();
    if (qs) redir.hash = qs;
    return NextResponse.redirect(redir, 301);
  }

  if (
    (pathname.startsWith("/floorplans/") || pathname.startsWith("/design/")) &&
    searchParams.get("ar") === "1"
  ) {
    const redir = req.nextUrl.clone();
    redir.searchParams.delete("ar");
    redir.hash = "ar";
    return NextResponse.redirect(redir, 301);
  }

  if (
    pathname.startsWith("/prefab-rooms/") &&
    (searchParams.has("neighborhood") || searchParams.has("locality"))
  ) {
    const nSlug = edgeSlugify(searchParams.get("neighborhood") || "");
    const lSlug = edgeSlugify(searchParams.get("locality") || "");
    const redir = req.nextUrl.clone();
    redir.searchParams.delete("neighborhood");
    redir.searchParams.delete("locality");
    const segs = pathname.replace(/\/+$/, "").split("/").filter(Boolean);
    const appendSegs = [nSlug, lSlug].filter((seg) => seg && !segs.includes(seg));
    if (appendSegs.length > 0 && segs.length <= 4) {
      redir.pathname = `/${[...segs, ...appendSegs].join("/")}`;
    }
    return NextResponse.redirect(redir, 301);
  }
  const isNoIndex = NOINDEX_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  // Native HTTP content negotiation (`Accept: text/markdown`) for AI agents
  const acceptHeader = (req.headers.get("accept") || "").toLowerCase();
  const mdIdx = acceptHeader.indexOf("text/markdown");
  const htmlIdx = acceptHeader.indexOf("text/html");
  const wantsMarkdown =
    (req.method === "GET" || req.method === "HEAD") &&
    mdIdx !== -1 &&
    (htmlIdx === -1 || mdIdx < htmlIdx) &&
    (pathname === "/" ||
      AGENT_MARKDOWN_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`)));

  if (wantsMarkdown) {
    const rewriteUrl = req.nextUrl.clone();
    rewriteUrl.pathname = "/api/agent-markdown";
    rewriteUrl.searchParams.set("path", pathname);
    const mdHeaders = new Headers(req.headers);
    mdHeaders.set("x-agent-target-path", pathname);
    return NextResponse.rewrite(rewriteUrl, {
      request: { headers: mdHeaders },
    });
  }

  const detectedCountry = cleanCountryIso(
    req.headers.get("cf-ipcountry") || req.headers.get("x-vercel-ip-country")
  );
  const acceptLang = req.headers.get("accept-language") || "";

  const requestHeaders = new Headers(req.headers);
  if (detectedCountry) {
    requestHeaders.set("x-user-country", detectedCountry);
  }

  const res = NextResponse.next({
    request: { headers: requestHeaders },
  });

  // Explicit HTTP X-Robots-Tag across all routes
  res.headers.set(
    "X-Robots-Tag",
    isNoIndex
      ? "noindex, nofollow"
      : "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"
  );

  // Dynamic RFC 8288 hreflang, Markdown index & ARD discovery Link header on HTML routes
  if (!isNoIndex && !pathname.startsWith("/_next") && !pathname.startsWith("/.well-known")) {
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
    const cleanPath = pathname === "/" ? "" : pathname;
    const canonical = `${siteUrl}${cleanPath}`;
    const userHreflang = resolveHreflangCodeForLocation(detectedCountry, acceptLang);
    res.headers.set(
      "Link",
      `<${canonical}>; rel="alternate"; hreflang="${userHreflang}", <${canonical}>; rel="alternate"; hreflang="en", <${canonical}>; rel="alternate"; hreflang="x-default", <${siteUrl}/llms.txt>; rel="alternate"; type="text/markdown", <${siteUrl}/.well-known/ard.json>; rel="ard"`
    );
    res.headers.set("Content-Signal", "search=yes, ai-input=yes, ai-train=yes");
  }

  return res;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest\\.webmanifest|.*\\.(?:png|jpg|jpeg|svg|webp|gif|ico|woff2?|css|js|map)$).*)",
  ],
};
