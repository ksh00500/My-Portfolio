"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/lib/types";
import { sceneChange } from "@/components/CinematicMotion";

export function Nav({ lang, name }: { lang: Locale; name: string }) {
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState("");
  const path = usePathname();
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);
  const ko = lang === "ko";
  const other = ko ? "en" : "ko";
  const home = path === `/${lang}`;
  // A language change on a standalone case study must stay a full page.
  const LanguageLink = /^\/(ko|en)\/projects\//.test(path) ? "a" : Link;
  const toOther = path.replace(/^\/(ko|en)(?=\/|$)/, `/${other}`);

  useEffect(() => {
    const onScroll = () => {
      header.current?.toggleAttribute("data-scrolled", window.scrollY > 32);
    };
    // The URL fragment can predate manual scrolling or a return from a
    // project. Only the currently visible chapter should drive this link.
    const followScene = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      setAnchor(id === "intro-title" ? "" : `#${id}`);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener(sceneChange, followScene);
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener(sceneChange, followScene);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const first = nav.current?.querySelector("a");
    first?.focus({ preventScroll: true });
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus({ preventScroll: true });
      } else if (
        event.key === "Tab" &&
        event.shiftKey &&
        event.target === first
      ) {
        event.preventDefault();
        toggle.current?.focus({ preventScroll: true });
      }
    };
    const outside = (event: Event) => {
      if (
        event.target instanceof Node &&
        !nav.current?.contains(event.target) &&
        !toggle.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const desktop = matchMedia("(min-width: 761px)");
    const close = () => setOpen(false);
    desktop.addEventListener("change", close);
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    window.addEventListener("popstate", close);
    return () => {
      desktop.removeEventListener("change", close);
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("popstate", close);
    };
  }, [open]);

  const items = [
    { href: `/${lang}/projects`, label: ko ? "프로젝트" : "Projects" },
    { href: `/${lang}#tech`, label: ko ? "기술" : "Skills" },
    { href: `/${lang}/experience`, label: ko ? "경력" : "Experience" },
    { href: `/${lang}/recognition`, label: ko ? "수상" : "Awards" },
    {
      href: `/${lang}#contact`,
      label: ko ? "연락하기" : "Contact",
      mobile: true,
    },
  ];

  return (
    <header
      ref={header}
      className="site-nav"
      data-home={home}
      data-expanded={open}
    >
      <div className="nav-primary">
        <Link
          className="brand"
          href={home ? "#intro-title" : `/${lang}`}
          onClick={() => setOpen(false)}
        >
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M4 2v28M16 2v28M28 2v28" />
            <g stroke="none" fill="currentColor">
              <rect x="0" y="6" width="8" height="12" rx="4" />
                <rect x="12" y="15" width="8" height="13" rx="4" fill="#efb75b" />
              <rect x="24" y="4" width="8" height="11" rx="4" />
            </g>
          </svg>
          <span>{name}</span>
        </Link>
        <nav
          id="main-navigation"
          ref={nav}
          className={open ? "nav-items open" : "nav-items"}
          aria-label={ko ? "주 메뉴" : "Main navigation"}
        >
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={item.mobile ? "nav-mobile" : undefined}
              onClick={() => setOpen(false)}
              aria-current={
                path === item.href
                  ? "page"
                  : path + anchor === item.href
                    ? "location"
                    : undefined
              }
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="nav-right">
          <LanguageLink
            href={toOther + (home ? anchor : "")}
            className="language-switch"
            hrefLang={other}
            lang={other}
            aria-label={ko ? "Switch to English" : "한국어로 전환"}
            onClick={() => setOpen(false)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="9.5" />
              <path d="M3 12h18M12 2.5c-5 5-5 14 0 19 5-5 5-14 0-19Z" />
            </svg>
            {other.toUpperCase()}
          </LanguageLink>
          <Link
            href={`/${lang}#contact`}
            className="nav-contact"
            aria-current={home && anchor === "#contact" ? "location" : undefined}
            onClick={() => setOpen(false)}
          >
            {ko ? "연락하기" : "Contact"}
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 19 19 5M6 5h13v13" />
            </svg>
          </Link>
          <button
            type="button"
            ref={toggle}
            className="menu-toggle"
            onClick={() => setOpen((value) => !value)}
            aria-label={
              open
                ? ko
                  ? "메뉴 닫기"
                  : "Close menu"
                : ko
                  ? "메뉴 열기"
                  : "Open menu"
            }
            aria-expanded={open}
            aria-controls="main-navigation"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={open ? "m5 5 14 14M5 19 19 5" : "M2 8h20M2 16h20"} />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
