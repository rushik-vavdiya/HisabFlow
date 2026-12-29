import { useEffect, useRef, useState } from "react";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Counts from the previous number to the new one
export const useCountUp = (target, duration = 900) => {
  const [value, setValue] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    const end = Number(target) || 0;
    // Animation frames pause in hidden tabs, so show the result directly there
    if (reducedMotion() || document.hidden) {
      from.current = end;
      setValue(end);
      return undefined;
    }
    const begin = from.current;
    let start;
    let frame;
    const step = (time) => {
      start ??= time;
      const progress = Math.min(1, (time - start) / duration);
      const next = progress === 1 ? end : Math.round(begin + (end - begin) * (1 - (1 - progress) ** 3));
      from.current = next;
      setValue(next);
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    const fallback = setTimeout(() => { from.current = end; setValue(end); }, duration + 200);
    return () => { cancelAnimationFrame(frame); clearTimeout(fallback); };
  }, [target, duration]);

  return value;
};

// Marks an element once it scrolls into view
export const useReveal = () => {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || !("IntersectionObserver" in window)) { setVisible(true); return undefined; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect(); }
    }, { threshold: 0.05, rootMargin: "0px 0px -40px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return [ref, visible];
};
