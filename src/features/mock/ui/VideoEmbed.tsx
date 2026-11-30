/**
 * Видеоразбор школы: YouTube, Vimeo или прямая ссылка на mp4/webm.
 * Пустой videoUrl → «Видеоразбор появится позже».
 */
export type VideoSource =
  | { kind: "youtube"; src: string }
  | { kind: "vimeo"; src: string }
  | { kind: "file"; src: string }
  | { kind: "link"; src: string }
  | null;

export function parseVideoUrl(raw: string | undefined | null): VideoSource {
  const url = (raw ?? "").trim();
  if (!url) return null;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.replace(/^www\.|^m\./, "");
  const ytId = (id: string | null | undefined) =>
    id && /^[\w-]{6,20}$/.test(id) ? { kind: "youtube" as const, src: `https://www.youtube-nocookie.com/embed/${id}` } : null;
  if (host === "youtu.be") return ytId(u.pathname.slice(1).split("/")[0]);
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") return ytId(u.searchParams.get("v"));
    const m = /^\/(embed|shorts|live)\/([\w-]+)/.exec(u.pathname);
    if (m) return ytId(m[2]);
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const m = /\/(\d{5,12})(?:\/([\da-f]+))?/.exec(u.pathname);
    if (m) {
      const h = m[2] ?? u.searchParams.get("h");
      return { kind: "vimeo", src: `https://player.vimeo.com/video/${m[1]}${h ? `?h=${h}` : ""}` };
    }
  }
  if (/\.(mp4|webm|m4v|mov)$/i.test(u.pathname)) return { kind: "file", src: u.toString() };
  return { kind: "link", src: u.toString() };
}

export function VideoEmbed({ url, title }: { url?: string | null; title: string }) {
  const v = parseVideoUrl(url);
  if (!v) return <p className="text-small text-muted">Видеоразбор появится позже</p>;
  if (v.kind === "link")
    return (
      <a href={v.src} target="_blank" rel="noopener noreferrer" className="text-small underline">
        Открыть видеоразбор
      </a>
    );
  return (
    <div className="aspect-video w-full max-w-2xl border border-rule bg-ink">
      {v.kind === "file" ? (
        <video src={v.src} controls preload="metadata" className="h-full w-full" title={title} />
      ) : (
        <iframe
          src={v.src}
          title={title}
          loading="lazy"
          allow="accelerometer; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="h-full w-full"
        />
      )}
    </div>
  );
}
