import renderToString, { renderToStringAsync } from "preact-render-to-string";
import { runWithDryContext, type DryRequestContext } from "../../content-types/dry-context.js";
import { mergeSeoLayers, type DrySeoLayers } from "../../content-types/dry-seo.js";
import { resolveImageSrc } from "../../storage/http-source.js";
import { path as adminPath, lang as siteLang } from "../config.js";
import { GLOBALS_CSS_HREF, HYDRATE_ENTRY_HREF, VEI_OVERLAY_HREF } from "./assets.js";
import { encodeCallLog } from "./dry-replay-codec.js";
import type { RouteMatch } from "./match.js";
import { installMediaSrcHook } from "./media-src-hook.js";
import { resolveMatchToVNode } from "./resolve-match.js";
import type { ModuleLoader } from "./route-tree.js";
import { installVeiMarkerHook } from "./vei-marker-hook.js";

installVeiMarkerHook();
// Also installed client-side (`apps/hydrate-client.ts`) - unlike the marker
// hook, whose attributes hydration never rewrites, a `src` that isn't
// resolved on both sides reverts to its raw storage id on any re-render.
installMediaSrcHook();

export type { PageProps, LayoutProps } from "./render-types.js";

/** `render.ts` owns the outer HTML document - `page.tsx`/`layout.tsx`
 * return inner content only (not `<html>`/`<body>` themselves, unlike real
 * Next.js). The static part of `<head>` (charset/viewport/css/scripts)
 * never depended on `dry()`, but the SEO cascade's `<title>`/meta tags
 * (`plans/reader.md`) now do - `renderPage` below waits for
 * `resolveMatchToVNode` to resolve before enqueuing ANY of `<head>`, not
 * just the SEO tags, since it's one document prefix. This used to be
 * enqueued immediately (see `render.test.ts`'s git history) - that no
 * longer costs anything real: `resolveMatchToVNode` already has to finish
 * before `renderToStringAsync` can run, so this only moves 1 enqueue call
 * later, not a full response buffer.
 *
 * `GLOBALS_CSS_HREF`/`HYDRATE_ENTRY_HREF` (`./assets.js`) are the SOURCE
 * paths in dev (Vite's dev server compiles+serves them directly) and the
 * built, hashed asset paths in production (Giai đoạn 3, read from the
 * client build's `manifest.json`).
 *
 * `/@vite/client` (dev only) is Vite's own HMR WebSocket client - needed
 * for `app-router-plugin.ts`'s full-reload broadcast to reach this page at
 * all. Never included in production (no dev server there to connect to).
 *
 * `HYDRATE_ENTRY_HREF`'s `<script type="module">` runs in BOTH dev and
 * prod, unlike `/@vite/client` - it's `hydrate-client.ts` (Giai đoạn 2),
 * not a dev-only debugging aid. */
// `lang` is a resolved process-wide constant (`options.ts`'s `resolveOptions`,
// `config.ts`), not per-request - so `<html lang>` bakes into this prefix the
// same way charset/viewport/css do, rather than being threaded through
// `buildSeoTags` alongside the per-request `origin`/`pathname`.
// Favicon isn't a built asset like `GLOBALS_CSS_HREF` below - it's a plain
// file an admin manages through the Media page (`system-media` permission,
// no rebuild needed to change it), served at a fixed, reserved path off the
// storage root the same way any other stored file is (`routes/storage.ts`).
// Both extensions are emitted unconditionally rather than checked for
// existence per request: a per-request `stat()` would either cost a real
// storage read on every page load, or (if baked into the cached page HTML
// instead) go stale until every cached page's `pages-cache` entry happens to
// get invalidated. Whichever one is actually uploaded 200s and the browser
// uses it; a missing one just 404s silently, same as no favicon configured
// at all - the neutral fallback this app already had before either existed.
const FAVICON_ICO_HREF = `${adminPath}/api/storage/favicon.ico`;
const FAVICON_PNG_HREF = `${adminPath}/api/storage/favicon.png`;
// Brand icons (Vancor blue), inline so no static asset or storage write is needed.
const BRAND_ICON_SVG_HREF = "data:image/svg+xml," + encodeURIComponent("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 64 64\"><circle cx=\"32\" cy=\"32\" r=\"32\" fill=\"#078dee\"/><g transform=\"translate(14 14) scale(1.5)\"><path fill=\"#fff\" fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M8.962 19.37C6.019 16.972 2 13.009 2 9.26C2 3.35 7.5.663 12 5.5C16.5.663 22 3.349 22 9.26c0 3.748-4.02 7.711-6.962 10.11C13.706 20.458 13.04 21 12 21s-1.706-.543-3.038-1.63m1.131-8.624q.133-.19.23-.325c.056.098.119.211.194.348l1.71 3.11c.166.302.33.598.493.813c.175.23.482.545.975.555c.493.009.813-.295.996-.518c.172-.209.345-.498.523-.794l.055-.093c.221-.367.36-.598.483-.764c.113-.153.179-.203.228-.23c.049-.028.125-.059.315-.077c.206-.02.474-.02.904-.02H18a.75.75 0 0 0 0-1.5h-.834c-.387 0-.73 0-1.016.027a2.2 2.2 0 0 0-.91.264a2.2 2.2 0 0 0-.694.644c-.171.231-.347.525-.546.857l-.048.08c-.087.144-.159.264-.224.368l-.21-.377l-1.709-3.108c-.154-.28-.307-.56-.463-.765c-.17-.223-.462-.52-.93-.544c-.467-.026-.789.237-.982.441c-.177.187-.36.448-.543.71l-.31.442c-.227.325-.37.527-.493.673c-.113.134-.176.178-.223.202c-.046.025-.118.051-.293.067c-.19.017-.438.018-.834.018H6a.75.75 0 0 0 0 1.5h.768c.357 0 .674 0 .94-.024c.29-.027.571-.085.85-.23c.28-.146.489-.343.676-.565c.173-.204.354-.463.559-.756z\"/></g></svg>");
const BRAND_APPLE_ICON_HREF = "data:image/png;base64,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";
const DOC_HEAD_PREFIX =
  `<!DOCTYPE html><html lang="${siteLang}"><head><meta charset="utf-8">` +
  '<meta name="viewport" content="width=device-width, initial-scale=1">' +
  `<link rel="icon" href="${FAVICON_ICO_HREF}">` +
  `<link rel="icon" type="image/png" href="${FAVICON_PNG_HREF}">` +
  `<link rel="icon" type="image/svg+xml" href="${BRAND_ICON_SVG_HREF}">` +
  `<link rel="apple-touch-icon" href="${BRAND_APPLE_ICON_HREF}">` +
  `<link rel="stylesheet" href="${GLOBALS_CSS_HREF}">` +
  (import.meta.env.DEV ? '<script type="module" src="/@vite/client"></script>' : "") +
  `<script type="module" src="${HYDRATE_ENTRY_HREF}"></script>` +
  `<script type="module" src="${VEI_OVERLAY_HREF}"></script>`;
const DOC_BODY_OPEN = "</head><body>";
const BODY_AND_HTML_CLOSE = "</body></html>";

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeAttr(text: string): string {
  return escapeHtml(text).replace(/"/g, "&quot;");
}

/** `resolveImageSrc` (`storage/http-source.ts`) returns either an already-
 * absolute `http(s)://` URL or a root-relative path (`/api/storage/...` or a
 * raw value that already started with `/`) - Open Graph/Twitter/JSON-LD
 * image URLs must be absolute per spec, so a relative result gets `origin`
 * prefixed here. `origin` itself can be `""` (no request context, e.g. a
 * unit test) - in that case this deliberately still returns the bare
 * relative path rather than fabricating a fake origin. */
function absoluteUrl(origin: string, urlOrPath: string): string {
  return /^https?:\/\//i.test(urlOrPath) ? urlOrPath : `${origin}${urlOrPath}`;
}

/** Turns the SEO cascade's final merged value (`dry-seo.ts`'s
 * `mergeSeoLayers`, already Default < Singleton < Entry < Page priority
 * applied) into real `<head>` tags: `<title>`/description/Open Graph/
 * Twitter Card (as before), plus canonical, `robots`, and `og:url`/
 * `og:type`/`og:site_name`. A field unset at every layer emits nothing - a
 * page with no SEO configured anywhere renders exactly like before this
 * feature existed (no `<title>` tag at all). `image` goes through
 * `resolveImageSrc` (`storage/http-source.ts`) for the same stored-id vs.
 * raw-URL resolution any other `image` field's `<img src>` already gets,
 * then `absoluteUrl` above for Open Graph/Twitter's absolute-URL
 * requirement. `origin`/`pathname` are this request's own
 * (`dryContext.origin`/`.pathname`, seeded by `page-handler.ts` via
 * `site-origin.ts`'s `resolveSiteOrigin`) - canonical/`og:url` are only
 * emitted when both are present, same "unset emits nothing" convention as
 * every other tag here (a unit test with no real request context just gets
 * `""` for both and skips them, rather than emitting a broken empty href). */
function buildSeoTags(layers: DrySeoLayers, origin: string, pathname: string): string {
  const seo = mergeSeoLayers(layers);
  let html = "";
  if (seo.metaTitle) {
    html += `<title>${escapeHtml(seo.metaTitle)}</title>`;
    html += `<meta property="og:title" content="${escapeAttr(seo.metaTitle)}">`;
    html += `<meta name="twitter:title" content="${escapeAttr(seo.metaTitle)}">`;
  }
  if (seo.description) {
    html += `<meta name="description" content="${escapeAttr(seo.description)}">`;
    html += `<meta property="og:description" content="${escapeAttr(seo.description)}">`;
    html += `<meta name="twitter:description" content="${escapeAttr(seo.description)}">`;
  }
  if (seo.image) {
    const absoluteImage = absoluteUrl(origin, resolveImageSrc(seo.image));
    html += `<meta property="og:image" content="${escapeAttr(absoluteImage)}">`;
    html += `<meta name="twitter:image" content="${escapeAttr(absoluteImage)}">`;
  }
  if (seo.noIndex === true) {
    html += '<meta name="robots" content="noindex">';
  }
  if (origin && pathname) {
    const canonical = `${origin}${pathname}`;
    html += `<link rel="canonical" href="${escapeAttr(canonical)}">`;
    html += `<meta property="og:url" content="${escapeAttr(canonical)}">`;
  }
  // `og:type`/`twitter:card`/`og:site_name` describe THIS page as a social
  // object - skipped entirely on a page with no SEO data at all (nothing
  // above set `seo.metaTitle`/`description`/`image`), same as everything
  // else in this function.
  if (seo.metaTitle || seo.description || seo.image) {
    html += `<meta property="og:type" content="${layers.entry ? "article" : "website"}">`;
    html += `<meta name="twitter:card" content="${seo.image ? "summary_large_image" : "summary"}">`;
    // Reuses the SEO Defaults singleton's own Title field as the site name
    // (`layers.default.metaTitle`) rather than adding a dedicated "site
    // name" field - see `status/seo-standard.md`.
    if (layers.default?.metaTitle) {
      html += `<meta property="og:site_name" content="${escapeAttr(layers.default.metaTitle)}">`;
    }
  }
  return html;
}

/** JSON-LD structured data: a `WebSite`/`Organization` pair whenever there's
 * a real site origin to anchor them to (from `layers.default`, the SEO
 * Defaults singleton - reusing `metaTitle`/`image` as `name`/`logo` rather
 * than adding dedicated fields), plus an `Article` object when this render's
 * `entry` tier is set (i.e. the page is a seo-enabled collection entry) -
 * `headline`/`description`/`image` off the same merged `seo`, `datePublished`/
 * `dateModified` off `entryDates` (`dry-context.ts`'s `seoEntryDates`, only
 * ever populated from a real `features.timestamps` column - never
 * fabricated). Escapes `<` in the serialized JSON so a title/description
 * containing `</script>` can't break out of the tag. */
function buildStructuredData(
  layers: DrySeoLayers,
  origin: string,
  pathname: string,
  entryDates: DryRequestContext["seoEntryDates"],
): string {
  const seo = mergeSeoLayers(layers);
  const graph: Record<string, unknown>[] = [];

  if (origin) {
    const siteName = layers.default?.metaTitle;
    const website: Record<string, unknown> = { "@type": "WebSite", url: origin };
    if (siteName) website.name = siteName;
    graph.push(website);

    const organization: Record<string, unknown> = { "@type": "Organization", url: origin };
    if (siteName) organization.name = siteName;
    if (layers.default?.image) organization.logo = absoluteUrl(origin, resolveImageSrc(layers.default.image));
    graph.push(organization);
  }

  if (layers.entry) {
    const article: Record<string, unknown> = { "@type": "Article" };
    if (seo.metaTitle) article.headline = seo.metaTitle;
    if (seo.description) article.description = seo.description;
    if (seo.image) article.image = absoluteUrl(origin, resolveImageSrc(seo.image));
    if (entryDates?.createdAt) article.datePublished = entryDates.createdAt;
    if (entryDates?.updatedAt) article.dateModified = entryDates.updatedAt;
    if (origin && pathname) article.url = `${origin}${pathname}`;
    // Only a bare `{ "@type": "Article" }` (nothing real to report) is
    // skipped - same "no real data, no tag" rule as everything above.
    if (Object.keys(article).length > 1) graph.push(article);
  }

  if (graph.length === 0) return "";
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
  return `<script type="application/ld+json">${json}</script>`;
}

/** Must be the LAST node inside `<body>` - `preact-iso/hydrate`'s own
 * `parent = isodata.parentNode` convention (see its source), which
 * `hydrate-client.ts` relies on to find its mount root without being told
 * one explicitly. Matches `preact-iso/prerender`'s own precedent exactly
 * (append after the fully rendered content, not before). */
const ISODATA_MARKER = '<script type="isodata"></script>';

/**
 * What `apps/vei/overlay.ts` needs before it can decide anything: the admin
 * base path (the site bundle has no other source for it) and whether THIS
 * render carries edit markers. Emitted on every page, including cached and
 * anonymous ones - it names no user and grants nothing, and leaving it out
 * of the cached variant would mean the overlay could never offer its button
 * to a signed-in admin browsing normally. `path` is a config value matching
 * `/^\/[a-z0-9/-]*$/` (`options.ts`), so it needs no escaping here.
 */
function veiConfigScript(editMode: boolean): string {
  return `<script type="application/json" id="dry-vei-config">{"path":${JSON.stringify(adminPath)},"edit":${editMode}}</script>`;
}

export interface RenderPageOptions {
  /** Fires with the FULL document (head+body+tail, same bytes already
   * streamed to the client) once rendering finishes - `page-handler.ts`
   * uses this to populate `pages-cache` without making the client wait on
   * the cache write, and without `render.ts` needing to know caching
   * exists at all. */
  onDocumentReady?: (fullHtml: string) => void;
  /** HTTP status for the response `renderPage` returns - e.g. `404` when
   * `page-handler.ts` renders the `404.tsx` fallback through this same
   * pipeline for a route miss. Fixed at the synchronous `new Response(...)`
   * call below, same as `headers` - unrelated to `onRenderError`, whose
   * fallback (see its own doc comment) can never change this. @default 200 */
  status?: number;
  /**
   * Renders a fallback document when resolving/rendering `match` throws -
   * `page-handler.ts` passes one that renders `500.tsx`. Only takes effect
   * if the failure happens before `<head>` has been enqueued: this
   * function already returned a `Response` with `status`/200 baked in
   * before any of this runs, so a fallback can still deliver a real error
   * page's MARKUP into the body, but can never correct the status code -
   * the same limitation every streaming-SSR framework has once bytes are in
   * flight. Once `<head>` IS already out, there's no clean recovery left at
   * all (real content bytes already sent) - the stream errors exactly as it
   * did before this option existed. Absent, or itself throwing, is the same
   * "stream errors" fallback too. */
  onRenderError?: (error: unknown) => Promise<string>;
}

/**
 * Renders 1 matched route to a streamed `Response`. See
 * `plans/app-router.md`'s "Quyết định kiến trúc" #1 for why this isn't
 * `renderToReadableStream` (confirmed, by spike, not to await a plain
 * `async function` component's own promise): the page + layout tree is
 * resolved bottom-up (`resolveMatchToVNode`) first - this is also where
 * every `dry()` call in the render happens, so `dryContext.seo` (the SEO
 * cascade's 3 layers, `dry-seo.ts`) is fully settled the moment this
 * resolves, before `<head>` is built. `<head>` (now including the SEO
 * tags) is enqueued, then the resolved vnode goes through
 * `renderToStringAsync` and is enqueued once ready, followed by the
 * embedded `dry()` replay log (`dry-replay-codec.ts`) `hydrate-client.ts`
 * needs to reconstruct the same tree client-side, then the isodata marker.
 * This is a real `ReadableStream` body the whole way, so it flows straight
 * through `adapters/node.ts`'s `sendFetchResponse` unchanged.
 */
export function renderPage(
  match: RouteMatch,
  dryContext: DryRequestContext,
  options: RenderPageOptions = {},
): Response {
  const encoder = new TextEncoder();
  let headSent = false;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        const vnode = await runWithDryContext(dryContext, () => resolveMatchToVNode(match));
        const seoLayers = dryContext.seo ?? {};
        const origin = dryContext.origin ?? "";
        const pathname = dryContext.pathname ?? "";
        const head =
          DOC_HEAD_PREFIX +
          buildSeoTags(seoLayers, origin, pathname) +
          buildStructuredData(seoLayers, origin, pathname, dryContext.seoEntryDates) +
          DOC_BODY_OPEN;
        controller.enqueue(encoder.encode(head));
        headSent = true;
        // Inside the context too, not just `resolveMatchToVNode`: nested
        // components render HERE, and a `dry()` call from one of them would
        // otherwise land outside the request it belongs to.
        const bodyHtml = await runWithDryContext(dryContext, () => renderToStringAsync(vnode as never));
        const replayData = `<script type="application/json" id="dry-replay-data">${encodeCallLog(dryContext.callLog ?? [])}</script>`;
        const rest = bodyHtml + replayData + veiConfigScript(dryContext.vei !== undefined) + ISODATA_MARKER + BODY_AND_HTML_CLOSE;
        controller.enqueue(encoder.encode(rest));
        controller.close();
        options.onDocumentReady?.(head + rest);
      } catch (error) {
        console.error("[drycms] page render failed:", error);
        if (!headSent && options.onRenderError) {
          try {
            controller.enqueue(encoder.encode(await options.onRenderError(error)));
            controller.close();
            return;
          } catch {
            // Fall through - the fallback itself failed, nothing left to do
            // but error the stream below.
          }
        }
        controller.error(error);
      }
    },
  });
  return new Response(stream, {
    status: options.status ?? 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

/**
 * A minimal, standalone HTML document for `loader` (typically the
 * `500.tsx`/`404.tsx` fallback) - no `dry()` context, no hydrate script, no
 * replay log, no VEI config, no layouts, just the site's CSS + a synchronous
 * `renderToString`. Used both as `page-handler.ts`'s `RenderPageOptions.
 * onRenderError` (the mid-stream fallback above) and directly for a failure
 * caught before `renderPage` was ever called (e.g. the content layer itself
 * failing to list its schema) - see that module's own doc comment. Kept
 * maximally independent of the content/DB layer deliberately: it must stay
 * renderable even when that's exactly what's broken.
 */
export async function renderErrorHtml(loader: ModuleLoader): Promise<string> {
  const { default: Component } = await loader();
  const vnode = await Component({ params: {} } as never);
  const body = renderToString(vnode as never);
  return (
    '<!DOCTYPE html><html><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    `<link rel="stylesheet" href="${GLOBALS_CSS_HREF}"></head><body>${body}</body></html>`
  );
}

/** Exported for `render.test.ts`/callers that want a synchronous render of
 * an already-resolved vnode without going through the streamed `Response`
 * (e.g. a future static-export path) - re-exported rather than importing
 * `preact-render-to-string` a second time elsewhere. */
export { renderToString, renderToStringAsync };
