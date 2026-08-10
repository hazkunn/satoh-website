"use client";

import { useEffect, useRef, useState } from "react";

interface CountUpProps {
  end: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  /** Group thousands with separators (e.g. 5000 → 5,000). Defaults to true. */
  separator?: boolean;
  decimals?: number;
  className?: string;
}

/**
 * Animates a number from 0 → end with an easeOutExpo curve the first time it
 * scrolls into view. Honors `prefers-reduced-motion` (shows the final value).
 */
export default function CountUp({
  end,
  duration = 1800,
  prefix = "",
  suffix = "",
  separator = true,
  decimals = 0,
  className = "",
}: CountUpProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [value, setValue] = useState(0);
  const started = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // Defer to avoid a synchronous setState inside the effect body.
      queueMicrotask(() => {
        setValue(end);
        started.current = true;
      });
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !started.current) {
          started.current = true;
          const startTime = performance.now();
          const tick = (now: number) => {
            const progress = Math.min((now - startTime) / duration, 1);
            const eased = 1 - Math.pow(2, -10 * progress); // easeOutExpo
            setValue(end * eased);
            if (progress < 1) {
              requestAnimationFrame(tick);
            } else {
              setValue(end);
            }
          };
          requestAnimationFrame(tick);
          observer.disconnect();
        }
      },
      { threshold: 0.4 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [end, duration]);

  const formatted = value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: separator,
  });

  return (
    <span ref={ref} className={className}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
