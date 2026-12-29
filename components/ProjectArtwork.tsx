// Original miniature illustrations for navigation, independent of technology records.
const art = new Map([
  ["zerotoken", "receipt"], ["illang", "cloud"], ["judgefight", "petal"],
  ["workflo", "connect"], ["index-survey-reward", "receipt"], ["gecko-village", "leaf"],
  ["martial-roguelike", "ridge"], ["nrctech-ddss", "data"], ["meet-keyda", "calendar"],
  ["senro", "tiles"], ["nrc-ddss", "data"], ["postit-meeting", "notes"],
  ["setstop", "timer"], ["mungsil", "cloud"], ["keyda", "key"],
  ["murim-roguelike", "ridge"], ["ysu-cloud-mlops", "layers"],
  ["fresk", "leaf"], ["skillmcp", "connect"], ["code-review-site", "code"],
  ["florence", "petal"], ["blueprinter", "layers"], ["web-chess", "rook"],
  ["portfolio-aws", "cloud"], ["cannonball", "orbit"], ["order-kiosk", "receipt"],
  ["timetable-generator", "calendar"], ["first-portfolio", "code"],
]);

export const hasArtwork = (slug: string) => art.has(slug);

const glyph = new Map([
  ["timer", "M17 3h10M22 4v5M32 13l4-4M22 23l6-8M22 10a14 14 0 1 0 .1 0"],
  ["cloud", "M13 32a8 8 0 1 1 0-16 10 10 0 0 1 20 3 6.5 6.5 0 0 1-1 13ZM17 23l4 4 7-8"],
  ["key", "M26 22a9 9 0 1 0-4-4L6 33v5h7v-5h5v-4h3ZM31 12l1-1"],
  ["leaf", "M12 33Q1 9 38 6q0 36-26 27ZM7 38l20-21M17 28v-8M22 23h7"],
  ["connect", "M19 16l6-6a7 7 0 0 1 10 10l-6 6m-4 2-6 6A7 7 0 0 1 9 24l6-6m1 10 12-12"],
  ["code", "m14 13-9 9 9 9m16-18 9 9-9 9M26 7l-8 30"],
  ["petal", "M22 21C-1 1 45 1 22 21C42-2 42 44 22 21C45 41-1 41 22 21C2 44 2-2 22 21Z"],
  ["rook", "M9 6h6v6h4V6h6v6h4V6h6v11l-5 4 2 11H12l2-11-5-4ZM9 37h26M14 21h16"],
  ["orbit", "M21 6a16 16 0 1 1-.1 0M7 26C-6 42 35 25 40 13q1-3-5-3"],
  ["receipt", "M11 6h22v32l-5-4-6 4-6-4-5 4ZM17 15h10M17 21h10M17 27h5"],
  ["calendar", "M8 10h28v27H8zM15 6v8M29 6v8M8 18h28M15 25h1m6 0h1m6 0h1m-15 6h1m6 0h1"],
]);

export function ProjectArtwork({ slug, coverUrl }: { slug: string; coverUrl?: string }) {
  if (coverUrl) return <span className="work-art" data-motif="photo" aria-hidden="true">
    <img className="project-cover-photo" src={coverUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />
  </span>;
  const motif = art.get(slug) || "layers";
  const path = glyph.get(motif);
  return (
    <span className="work-art" data-motif={motif} aria-hidden="true">
      {path ? (
        <svg viewBox="0 0 44 44"><path d={path} /></svg>
      ) : (
        <><i /><i /><i /></>
      )}
    </span>
  );
}
