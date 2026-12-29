import { useEffect, useLayoutEffect, useRef, useState } from "react";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const animateCount = (target, duration, onFrame) => {
  const end = Number(target) || 0;
  if (reducedMotion() || document.hidden) {
    onFrame(end, true);
    return () => {};
  }
  let start;
  let frame;
  let from = onFrame.from ?? 0;
  const step = (time) => {
    start ??= time;
    const progress = Math.min(1, (time - start) / duration);
    const next = progress === 1 ? end : Math.round(from + (end - from) * (1 - (1 - progress) ** 3));
    onFrame(next, progress === 1);
    if (progress < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  const fallback = setTimeout(() => onFrame(end, true), duration + 200);
  return () => { cancelAnimationFrame(frame); clearTimeout(fallback); };
};

// Counts from the previous number to the new one
export const useCountUp = (target, duration = 900) => {
  const [value, setValue] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    const startFrom = from.current;
    return animateCount(target, duration, Object.assign((next) => {
      from.current = next;
      setValue(next);
    }, { from: startFrom }));
  }, [target, duration]);

  return value;
};

// Same count-up animation, written straight to the DOM so parent trees stay still
export const useCountUpText = (target, format, duration = 900) => {
  const ref = useRef(null);
  const from = useRef(0);
  const formatRef = useRef(format);
  formatRef.current = format;

  useLayoutEffect(() => {
    const startFrom = from.current;
    if (ref.current) ref.current.textContent = formatRef.current(startFrom);
    return animateCount(target, duration, Object.assign((next) => {
      from.current = next;
      if (ref.current) ref.current.textContent = formatRef.current(next);
    }, { from: startFrom }));
  }, [target, duration]);

  return ref;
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

// Scroll position of an element through the viewport, 0 when it enters and 1 when it leaves
export const useScrollProgress = () => {
  const ref = useRef(null);
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    if (reducedMotion()) return undefined;
    let frame;
    const update = () => {
      frame = null;
      const node = ref.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const total = rect.height + window.innerHeight;
      setProgress(Math.min(1, Math.max(0, (window.innerHeight - rect.top) / total)));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); cancelAnimationFrame(frame); };
  }, []);
  return [ref, progress];
};

// Same scroll-linked transform as useScrollProgress, applied without React re-renders
export const useScrollTransform = (toTransform) => {
  const outer = useRef(null);
  const inner = useRef(null);
  const toTransformRef = useRef(toTransform);
  toTransformRef.current = toTransform;

  useEffect(() => {
    if (reducedMotion()) return undefined;
    let frame;
    const update = () => {
      frame = null;
      const node = outer.current;
      if (!node || !inner.current) return;
      const rect = node.getBoundingClientRect();
      const total = rect.height + window.innerHeight;
      const progress = Math.min(1, Math.max(0, (window.innerHeight - rect.top) / total));
      inner.current.style.transform = toTransformRef.current(progress);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); cancelAnimationFrame(frame); };
  }, []);

  return { outer, inner };
};

// Pulls an element a little toward the pointer
export const useMagnetic = (strength = 0.25) => {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || reducedMotion() || !matchMedia("(hover: hover)").matches) return undefined;
    node.style.transition = "transform 0.5s cubic-bezier(0.22, 1, 0.36, 1)";
    let frame = 0;
    const move = (e) => {
      const x = e.clientX;
      const y = e.clientY;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const rect = node.getBoundingClientRect();
        node.style.transform = `translate(${(x - rect.left - rect.width / 2) * strength}px, ${(y - rect.top - rect.height / 2) * strength}px)`;
      });
    };
    const leave = () => { node.style.transform = ""; };
    node.addEventListener("pointermove", move);
    node.addEventListener("pointerleave", leave);
    return () => { node.removeEventListener("pointermove", move); node.removeEventListener("pointerleave", leave); cancelAnimationFrame(frame); };
  }, [strength]);
  return ref;
};

// Tilts a card in 3D toward the pointer
export const useTilt = (max = 6) => {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || reducedMotion() || !matchMedia("(hover: hover)").matches) return undefined;
    node.style.transition = "transform 0.6s cubic-bezier(0.22, 1, 0.36, 1)";
    let frame = 0;
    const move = (e) => {
      const x = e.clientX;
      const y = e.clientY;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const rect = node.getBoundingClientRect();
        const px = (x - rect.left) / rect.width - 0.5;
        const py = (y - rect.top) / rect.height - 0.5;
        node.style.transform = `perspective(1200px) rotateY(${px * max}deg) rotateX(${-py * max}deg)`;
      });
    };
    const leave = () => { node.style.transform = ""; };
    node.addEventListener("pointermove", move);
    node.addEventListener("pointerleave", leave);
    return () => { node.removeEventListener("pointermove", move); node.removeEventListener("pointerleave", leave); cancelAnimationFrame(frame); };
  }, [max]);
  return ref;
};
