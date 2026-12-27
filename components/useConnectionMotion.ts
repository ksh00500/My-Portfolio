import { useLayoutEffect, useRef, type RefObject } from "react";

type View = { project: string; skill: string; all: boolean; gallery: boolean; expanded: boolean; order: string[]; folder?: string };
const soft = "cubic-bezier(.2,.76,.23,1)";
const glide = "cubic-bezier(.4,.02,.18,1)";
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Animate the live controls. A short-lived, inert copy holds only outgoing artwork.
 * Measurements are local to the canvas, so keyboard scrolling doesn't skew the path. */
export function useConnectionMotion(root: RefObject<HTMLDivElement | null>, view: View) {
  const before = useRef<{ view: View; copy: HTMLElement; height: number } | null>(null);
  const stop = useRef<() => void>(() => {});
  function capture() {
    stop.current();
    before.current = null;
    const canvas = root.current?.querySelector<HTMLElement>(".graph-canvas");
    if (!canvas || !canvas.animate || reduced()) return;
    const copy = canvas.cloneNode(false) as HTMLElement;
    // Only the wheel and small branch rows need an outgoing layer. Never
    // duplicate the entire project catalogue, even during rapid selections.
    for (const area of canvas.querySelectorAll(".graph-wheel,.graph-projects")) {
      copy.append(area.cloneNode(true));
    }
    copy.inert = true;
    copy.setAttribute("aria-hidden", "true");
    copy.querySelectorAll("[id], [data-point], [data-cycle]").forEach(el => {
      el.removeAttribute("id");
      el.removeAttribute("data-point");
      el.removeAttribute("data-cycle");
    });
    before.current = { view, copy, height: canvas.offsetHeight };
  }

  useLayoutEffect(() => {
    const last = before.current;
    before.current = null;
    const el = root.current;
    if (!el || !last || reduced()) return;
    const { view: prev, copy } = last;
    const canvas = el.querySelector<HTMLElement>(".graph-canvas")!;
    const wheel = canvas.querySelector<HTMLElement>(".graph-wheel")!;
    const compact = getComputedStyle(canvas).gridTemplateRows.split(" ").length > 1;
    const project = view.project !== prev.project;
    const skill = view.skill !== prev.skill;
    const scope = view.all !== prev.all || view.gallery !== prev.gallery;
    const resize = view.expanded !== prev.expanded;
    const turn = prev.order.indexOf(view.skill);
    const rotate = !project && skill && turn > 0 && prev.order.length === view.order.length;
    const animations: Animation[] = [];
    const play = (node: Element | null, frames: Keyframe[], duration: number, delay = 0, easing = soft) => {
      if (node) animations.push(node.animate(frames, { duration, delay, easing, fill: "backwards" }));
    };
    const enter = (x: number, y: number, scale = 1) => [
      { opacity: 0, transform: "translate(" + x + "px," + y + "px) scale(" + scale + ")" },
      { opacity: 1, transform: "none" },
    ];
    // The overlay is never queried as a source of controls or announcements.
    if (resize || rotate || (!skill && !project)) copy.querySelector(".graph-wheel")?.remove();
    if (!skill && !scope) copy.querySelector(".graph-projects")?.remove();
    if (copy.childElementCount) {
      copy.dataset.leaving = "";
      copy.style.top = canvas.offsetTop + "px";
      copy.style.height = canvas.offsetHeight + "px";
      el.append(copy);
      const out = copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 175, fill: "forwards" });
      animations.push(out);
      out.onfinish = () => copy.remove();
    }

    if (resize) {
      if (!view.expanded) play(wheel, enter(compact ? 0 : -12, compact ? -12 : 0, .96), 360, 30);
      play(canvas.querySelector(".project-gallery"), enter(compact ? 0 : 14, compact ? 12 : 0, .985), 340);
    } else if (rotate) {
      // Rotate along the ellipse, never across the central artwork. Keep labels upright.
      const n = view.order.length;
      const delta = (turn > n / 2 ? turn - n : turn) * 2 * Math.PI / n;
      const rx = wheel.offsetWidth * .37, ry = wheel.offsetHeight * .37;
      wheel.querySelectorAll<HTMLElement>(".graph-node").forEach((node, i) => {
        const angle = i * Math.PI * 2 / n + (compact ? Math.PI / 2 : 0);
        const arc = Array.from({ length: 17 }, (_, step) => {
          const from = angle + delta * (1 - step / 16);
          const dx = rx * (Math.cos(from) - Math.cos(angle));
          const dy = ry * (Math.sin(from) - Math.sin(angle));
          return { transform: "translate(" + dx + "px," + dy + "px)" };
        });
        play(node, arc, 510, 0, glide);
        play(node.querySelector(".node-name"), [{opacity:1},{opacity:.12,offset:.34},{opacity:.12,offset:.63},{opacity:1}],510,0,glide);
      });
    } else if (skill || project) {
      play(wheel.querySelector(".graph-focus"), enter(compact ? 0 : 21, compact ? 20 : 0, .88), 415, 70);
      wheel.querySelectorAll<HTMLElement>(".graph-node").forEach((node, i) => {
        if (!i && !skill) return;
        play(node, enter(0, 9, .83), 360, 64 + i * 22);
      });
    }
    // Reserve the outgoing height during a collapse so the content below
    // doesn't jump over the grid when switching back to individual branches.
    const deltaHeight = last.height - canvas.offsetHeight;
    if (deltaHeight > 16 && (scope || skill)) {
      const margin = parseFloat(getComputedStyle(canvas).marginBottom);
      play(canvas, [{ marginBottom: margin + deltaHeight + "px" }, { marginBottom: margin + "px" }], 360);
    }
    if (project || scope) play(el.querySelector(".graph-foot"), enter(0, 8), 325, 65);
    if (!resize && (skill || scope)) {
      const matches = canvas.querySelector('.gallery-body[data-mode="matches"]');
      if (matches) {
        // Reveal the names from their headings as the wheel settles.
        matches.querySelectorAll(".folder-group").forEach((group, i) => {
          const delay = (rotate ? 105 : 35) + i * 38;
          play(group.querySelector(".folder-row"), enter(0, -5), 290, delay);
          play(group.querySelector(".match-strip"), [
            { opacity: 0, transform: "translateY(-7px)", clipPath: "inset(0 0 100% 0)" },
            { opacity: 1, transform: "none", clipPath: "inset(0 0 0% 0)" },
          ], 375, delay + 45);
        });
        play(canvas.querySelector(".gallery-tools"), enter(0, 4), 280, 145);
      } else if (scope || !view.all) {
        play(canvas.querySelector(".project-gallery"), enter(compact ? 0 : 12, compact ? 10 : 0, .98), 395, 45);
      }
      canvas.querySelectorAll(".graph-work").forEach((row, i) => {
        play(row, enter(compact ? 14 : 0, compact ? 0 : 14), 365, 80 + i * 38);
      });
      play(canvas.querySelector(".graph-branches"), [{opacity:.08},{opacity:1}],365,rotate ? 180 : 70);
    }
    if (project) {
      play(canvas.querySelector(".graph-work[data-current] .skill-cover, .gallery-tile[aria-pressed=true] .gallery-icon"), [
        {scale:".92"},{scale:"1.04",offset:.64},{scale:"1"}
      ], 360);
    }
    // Direction follows the action: from a project back to its stack, or out to its works.
    const trail = canvas.querySelector(".flow-route[data-active] .flow-glint");
    const outward = skill || scope;
    play(trail, [
      { strokeDashoffset: outward ? ".22" : "-1", opacity: 0 },
      { opacity: .95, offset: .25 }, { opacity: .95, offset: .72 },
      { strokeDashoffset: outward ? "-1" : ".22", opacity: 0 },
    ], 595, rotate ? 245 : 40, glide);
    function cancel() {
      animations.forEach(a => a.cancel());
      copy.remove();
    }
    stop.current = cancel;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    media.addEventListener("change", cancel);
    return () => {
      media.removeEventListener("change", cancel);
      cancel();
    };
  }, [root, view.project, view.skill, view.all, view.gallery, view.expanded, view.folder, view.order.join("\n")]);
  return capture;
}
