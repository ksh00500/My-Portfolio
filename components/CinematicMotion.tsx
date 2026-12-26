"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useSelectedLayoutSegment } from "next/navigation";
import Link from "next/link";

export const sceneChange = "portfolio:scene";

interface Scene {
  id: string;
  label: string;
  color: string;
}

/** Native page scrolling, with a labeled, accessible scene index. No scroll interception. */
export function CinematicMotion() {
  const path = usePathname();
  // Opening an intercepted project changes the URL but leaves the main
  // section in place. Don't reset its reveal effects or banner measurements.
  const section = useSelectedLayoutSegment();
  const progress = useRef<HTMLDivElement>(null);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [active, setActive] = useState("");
  useEffect(() => {
    const sections = Array.from(
      document.querySelectorAll<HTMLElement>("#main-content [data-chapter]"),
    ).filter(
      (section) =>
        section.getClientRects().length &&
        (section.id || section.querySelector("#intro-title")),
    );
    const sceneList = sections.map((section) => ({
      id: section.id || "intro-title",
      label: section.dataset.sceneLabel || section.dataset.chapter || "",
      color: /^#[0-9a-f]{6}$/i.test(section.dataset.sceneColor || "")
        ? section.dataset.sceneColor!
        : "#b8d8c1",
    }));
    setScenes(sceneList);
    const root = document.documentElement;
    const reduced = matchMedia("(prefers-reduced-motion:reduce)");
    let frame = 0;
    let last = "";
    const update = () => {
      frame = 0;
      const max = root.scrollHeight - innerHeight;
      const pct = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
      if (progress.current) progress.current.style.transform = `scaleX(${pct})`;
      let index = 0;
      for (let i = 0; i < sections.length; i++) {
        if (sections[i].getBoundingClientRect().top > innerHeight * 0.5) break;
        index = i;
      }
      // Short final sections may never reach the midpoint.
      if (max > 0 && scrollY >= max - 1) index = sections.length - 1;
      const scene = sceneList[index];
      if (scene && scene.id !== last) {
        last = scene.id;
        setActive(scene.id);
        root.style.setProperty("--scene-color", scene.color);
        document.dispatchEvent(
          new CustomEvent(sceneChange, { detail: scene.id }),
        );
      }
    };
    const scroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    addEventListener("scroll", scroll, { passive: true });
    addEventListener("resize", scroll);
    const preview = document.querySelector<HTMLElement>(".preview-banner");
    const resize = new ResizeObserver(() => {
      if (preview) {
        root.style.setProperty("--portfolio-preview-height", `${preview.offsetHeight}px`);
      }
      scroll();
    });
    if (preview) resize.observe(preview);
    resize.observe(document.body);
    const elements = Array.from(
      document.querySelectorAll<HTMLElement>(
        ".section-heading,.project-card,.about-intro,.career-row,.award-row,.honor-card,.feature-sequence-heading,.sequence-act",
      ),
    );
    let observer: IntersectionObserver | undefined;
    function configure() {
      observer?.disconnect();
      elements.forEach((element) => element.classList.remove("reveal-pending"));
      if (reduced.matches || !("IntersectionObserver" in window)) return;
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries)
            if (entry.isIntersecting) {
              entry.target.classList.remove("reveal-pending");
              observer?.unobserve(entry.target);
            }
        },
        { threshold: 0.05, rootMargin: "0px 0px -20px 0px" },
      );
      for (const element of elements)
        if (element.getBoundingClientRect().top > innerHeight) {
          element.classList.add("reveal-pending");
          observer.observe(element);
        }
    }
    configure();
    reduced.addEventListener("change", configure);
    const focus = (event: FocusEvent) => {
      if (event.target instanceof Element)
        event.target
          .closest(".reveal-pending")
          ?.classList.remove("reveal-pending");
    };
    document.addEventListener("focusin", focus);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer?.disconnect();
      elements.forEach((element) => element.classList.remove("reveal-pending"));
      root.style.removeProperty("--scene-color");
      if (preview) root.style.removeProperty("--portfolio-preview-height");
      resize.disconnect();
      removeEventListener("scroll", scroll);
      removeEventListener("resize", scroll);
      reduced.removeEventListener("change", configure);
      document.removeEventListener("focusin", focus);
    };
  }, [section]);
  return (
    <>
      <div className="cinema-progress" ref={progress} aria-hidden="true" />
      {scenes.length > 0 && (
        <nav
          className="scene-index"
          data-intro={active === "intro-title"}
          aria-label={path.startsWith("/en") ? "Page sections" : "페이지 섹션"}
        >
          {scenes.map((scene, index) => (
            <Link
              key={scene.id}
              href={`#${scene.id}`}
              aria-label={scene.label}
              aria-current={active === scene.id ? "location" : undefined}
            >
              <span className="scene-label">
                {String(index + 1).padStart(2, "0")} · {scene.label}
              </span>
              <i aria-hidden="true" />
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}
