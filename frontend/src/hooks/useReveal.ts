import { useEffect, useRef, useState } from 'react';

/** True when the user has asked the system for less motion. */
export const prefersReducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Entrance animations: `shown` turns true once, the first time the element scrolls into view
 * (immediately for users who prefer less motion). It never turns false again, so later data
 * changes don't replay the animation.
 */
export function useReveal<T extends Element>() {
  const ref = useRef<T>(null);
  const [shown, setShown] = useState(prefersReducedMotion);

  useEffect(() => {
    if (shown) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          // Next frame, so the starting state (width 0, scale 0) is painted before the transition.
          requestAnimationFrame(() => setShown(true));
          io.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [shown]);

  return { ref, shown };
}

/** Counts from 0 to `target` once `start` is true (ease-out). Afterwards it simply follows `target`. */
export function useCountUp(target: number, start: boolean, duration = 900): number {
  const [value, setValue] = useState(prefersReducedMotion() ? target : 0);
  const done = useRef(prefersReducedMotion());

  useEffect(() => {
    if (done.current) {
      setValue(target);
      return;
    }
    if (!start) return;
    let frame = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min((now - t0) / duration, 1);
      setValue(target * (1 - Math.pow(1 - k, 3)));
      if (k < 1) frame = requestAnimationFrame(step);
      else done.current = true;
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, start, duration]);

  return value;
}
