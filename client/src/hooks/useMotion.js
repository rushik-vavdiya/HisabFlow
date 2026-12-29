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

// Pulls an element a little toward the pointer
export const useMagnetic = (strength = 0.25) => {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || reducedMotion() || !matchMedia("(hover: hover)").matches) return undefined;
    node.style.transition = "transform 0.5s cubic-bezier(0.22, 1, 0.36, 1)";
    const move = (e) => {
      const rect = node.getBoundingClientRect();
      const x = (e.clientX - rect.left - rect.width / 2) * strength;
      const y = (e.clientY - rect.top - rect.height / 2) * strength;
      node.style.transform = `translate(${x}px, ${y}px)`;
    };
    const leave = () => { node.style.transform = ""; };
    node.addEventListener("pointermove", move);
    node.addEventListener("pointerleave", leave);
    return () => { node.removeEventListener("pointermove", move); node.removeEventListener("pointerleave", leave); };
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
    const move = (e) => {
      const rect = node.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;
      node.style.transform = `perspective(1200px) rotateY(${px * max}deg) rotateX(${-py * max}deg)`;
    };
    const leave = () => { node.style.transform = ""; };
    node.addEventListener("pointermove", move);
    node.addEventListener("pointerleave", leave);
    return () => { node.removeEventListener("pointermove", move); node.removeEventListener("pointerleave", leave); };
  }, [max]);
  return ref;
};
