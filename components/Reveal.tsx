"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ElementType,
  type ReactNode,
} from "react";

type Variant = "fade-up" | "fade-in" | "scale-up" | "slide-left" | "slide-right";

interface RevealProps {
  children: ReactNode;
  /** Element type to render. Defaults to a div. */
  as?: ElementType;
  /** Entrance style. Defaults to "fade-up". */
  variant?: Variant;
  /** Stagger delay in milliseconds. */
  delay?: number;
  /** IntersectionObserver threshold (0–1). */
  threshold?: number;
  /** Animate only the first time it enters the viewport. Defaults to true. */
  once?: boolean;
  /** Extra classes forwarded to the rendered element. */
  className?: string;
  style?: CSSProperties;
}

/**
 * Wraps content and fades/slides it in the first time it scrolls into view.
 *
 * Server-safe: the markup is rendered to HTML on the server; this client
 * component only toggles the `is-visible` class via IntersectionObserver.
 * Honors `prefers-reduced-motion` (content shows instantly).
 */
export default function Reveal({
  children,
  as,
  variant = "fade-up",
  delay = 0,
  threshold = 0.15,
  once = true,
  className = "",
  style,
}: RevealProps) {
  const Tag = (as ?? "div") as ElementType;
  const ref = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // Defer to avoid a synchronous setState inside the effect body.
      queueMicrotask(() => setVisible(true));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting) {
          setVisible(true);
          if (once) observer.disconnect();
        } else if (!once) {
          setVisible(false);
        }
      },
      { threshold, rootMargin: "0px 0px -8% 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [once, threshold]);

  const variantClass = variant === "fade-up" ? "" : `reveal--${variant}`;

  return (
    <Tag
      ref={ref}
      className={`reveal ${variantClass} ${visible ? "is-visible" : ""} ${className}`.trim()}
      style={{ transitionDelay: `${delay}ms`, ...style }}
    >
      {children}
    </Tag>
  );
}
