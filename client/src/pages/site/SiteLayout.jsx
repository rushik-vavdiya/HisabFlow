import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { ArrowUpRight, Menu, Moon, Sun, X } from "lucide-react";
import { Logo } from "../../components/layout/Logo.jsx";
import { toggleTheme } from "../../hooks/usePreferences.js";
import { useMagnetic, useReveal } from "../../hooks/useMotion.js";

const LINKS = [["/", "Home"], ["/pricing", "Pricing"], ["/about", "About"], ["/faq", "FAQ"], ["/contact", "Contact"]];

export const Container = ({ className = "", children }) => <div className={`mx-auto w-full max-w-[1600px] px-5 sm:px-8 ${className}`}>{children}</div>;

export const Reveal = ({ children, className = "", stagger, as: Tag = "div" }) => {
  const [ref, visible] = useReveal();
  return <Tag ref={ref} className={`${stagger ? "reveal-stagger" : "reveal"} ${visible ? "is-visible" : ""} ${className}`}>{children}</Tag>;
};

// Splits a headline into lines that slide up one after another
export const SplitHeading = ({ lines, as: Tag = "h1", className = "", delay = 0 }) => (
  <Tag className={className}>
    {lines.map((line, i) => (
      <span key={i} className="split-line">
        <span style={{ animationDelay: `${delay + i * 110}ms` }}>{line}</span>
      </span>
    ))}
  </Tag>
);

export const Scribble = ({ children, color = "var(--color-coral)" }) => (
  <span className="scribble">
    {children}
    <svg viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true">
      <path d="M2 8 C 40 2, 80 2, 110 6 S 170 11, 198 4" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" />
    </svg>
  </span>
);

export const CtaLink = ({ to, children, secondary, className = "" }) => {
  const ref = useMagnetic(0.18);
  return (
    <Link ref={ref} to={to} className={`btn-roll inline-flex h-12 items-center justify-center gap-2 rounded-full pl-6 pr-5 text-[14px] font-medium transition-colors duration-300 ${secondary ? "border border-stone-300 bg-transparent text-stone-900 hover:border-stone-900" : "bg-stone-900 text-canvas hover:bg-brand-600 dark:hover:text-stone-950"} ${className}`}>
      <span className="roll"><span>{children}</span><span aria-hidden="true">{children}</span></span>
      <ArrowUpRight className="arrow size-4" />
    </Link>
  );
};

export const Pill = ({ children, className = "" }) => (
  <span className={`inline-flex items-center gap-2 rounded-full border border-stone-300 bg-surface/70 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-stone-600 backdrop-blur ${className}`}>
    <span className="size-1.5 rounded-full bg-coral" />{children}
  </span>
);

export const SectionHead = ({ eyebrow, title, children, center, action, className = "" }) => (
  <Reveal className={`mb-12 flex flex-col gap-6 sm:mb-16 ${center ? "items-center text-center" : "lg:flex-row lg:items-end lg:justify-between"} ${className}`}>
    <div className={center ? "flex max-w-3xl flex-col items-center" : "max-w-3xl"}>
      <Pill>{eyebrow}</Pill>
      <h2 className="display mt-5 text-[42px] text-stone-900 sm:text-[60px] xl:text-[68px]">{title}</h2>
      {children && <p className={`mt-5 max-w-xl text-[16px] leading-relaxed text-stone-600 sm:text-[17px] ${center ? "mx-auto" : ""}`}>{children}</p>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </Reveal>
);

// Rounded card with a soft light that follows the pointer
export const Bento = ({ as: Tag = "div", className = "", children, tone = "surface", ...props }) => {
  const tones = {
    surface: "border border-stone-200 bg-surface",
    muted: "border border-stone-200 bg-stone-100",
    night: "bg-night text-paper",
    green: "bg-brand-600 text-white",
    mustard: "bg-mustard text-night",
    coral: "bg-coral text-white",
  };
  const move = (e) => {
    const node = e.currentTarget;
    const x = e.clientX;
    const y = e.clientY;
    if (node._spotFrame) return;
    node._spotFrame = requestAnimationFrame(() => {
      node._spotFrame = 0;
      const r = node.getBoundingClientRect();
      node.style.setProperty("--x", `${x - r.left}px`);
      node.style.setProperty("--y", `${y - r.top}px`);
    });
  };
  return (
    <Tag onPointerMove={move} className={`spot group/bento relative overflow-hidden rounded-3xl transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:shadow-lift ${tones[tone]} ${className}`} {...props}>
      {children}
    </Tag>
  );
};

export const PageIntro = ({ eyebrow, title, children, aside }) => (
  <section className="grain relative overflow-hidden">
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-full opacity-60 [background-image:linear-gradient(var(--color-stone-200)_1px,transparent_1px),linear-gradient(90deg,var(--color-stone-200)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)]" />
    <Container className="relative flex flex-col items-center pb-16 pt-36 text-center sm:pb-20 sm:pt-44">
      <span className="animate-fade"><Pill>{eyebrow}</Pill></span>
      <SplitHeading lines={[title]} className="display mt-6 max-w-5xl text-[50px] text-stone-900 sm:text-[80px] xl:text-[96px]" delay={80} />
      {children && <p className="mt-6 max-w-xl animate-rise text-[17px] leading-relaxed text-stone-600 sm:text-[18px] [animation-delay:350ms]">{children}</p>}
      {aside && <div className="mt-10 animate-rise [animation-delay:500ms]">{aside}</div>}
    </Container>
  </section>
);

export const ClosingCta = () => {
  const user = useSelector((state) => state.auth.user);
  return (
    <section className="mt-auto py-16 sm:py-24">
      <Container>
        <Reveal className="grain relative overflow-hidden rounded-[32px] bg-night px-6 py-16 text-center text-paper sm:px-12 sm:py-24">
          <div aria-hidden="true" className="absolute inset-0 opacity-[0.07] [background-image:repeating-linear-gradient(to_bottom,transparent_0_47px,currentColor_47px_48px)]" />
          <div aria-hidden="true" className="float-slow absolute -left-10 top-10 hidden h-28 w-44 rotate-[-12deg] rounded-2xl bg-mustard p-4 text-left text-night shadow-pop md:block"><p className="font-mono text-[10px] uppercase tracking-wider opacity-70">Saved this month</p><p className="display mt-2 text-[32px]">₹22,140</p></div>
          <div aria-hidden="true" className="float-slow absolute -right-8 bottom-10 hidden h-28 w-44 rotate-[10deg] rounded-2xl bg-coral p-4 text-left text-white shadow-pop [animation-delay:-3s] md:block"><p className="font-mono text-[10px] uppercase tracking-wider opacity-80">Bills on time</p><p className="display mt-2 text-[32px]">12 / 12</p></div>
          <div className="relative mx-auto max-w-3xl">
            <Pill className="border-white/20! bg-white/5! text-paper/70!">Ready when you are</Pill>
            <h2 className="display mt-6 text-[48px] sm:text-[88px]">Open a fresh page in your <em className="text-mustard">hisab.</em></h2>
            <p className="mx-auto mt-5 max-w-md text-[16px] text-paper/60">Set up your first account in a couple of minutes. The Free plan stays free.</p>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
              <Link to={user ? "/dashboard" : "/register"} className="btn-roll inline-flex h-14 items-center gap-2 rounded-full bg-paper pl-7 pr-6 text-[15px] font-medium text-night transition-colors hover:bg-mustard">
                <span className="roll"><span>{user ? "Open dashboard" : "Create free account"}</span><span aria-hidden="true">{user ? "Open dashboard" : "Create free account"}</span></span>
                <ArrowUpRight className="arrow size-4" />
              </Link>
              <Link to="/contact" className="inline-flex h-14 items-center rounded-full border border-white/20 px-7 text-[15px] text-paper/80 transition-colors hover:border-white/50 hover:text-paper">Talk to us</Link>
            </div>
            <p className="mt-8 font-mono text-[11px] uppercase tracking-[0.12em] text-paper/40">Free plan · No card needed · Cancel anytime</p>
          </div>
        </Reveal>
      </Container>
    </section>
  );
};

export const SiteLayout = () => {
  const { user, ready } = useSelector((state) => state.auth);
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
    const page = LINKS.find(([to]) => to === pathname)?.[1];
    document.title = pathname === "/" ? "HisabFlow · Bookkeeping for homes and small businesses" : `${page || "Page"} · HisabFlow`;
  }, [pathname]);

  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setScrolled(window.scrollY > 24);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
  }, []);

  const navLink = ({ isActive }) => `wipe pb-0.5 text-[14px] transition-colors ${isActive ? "text-stone-900" : "text-stone-500 hover:text-stone-900"}`;

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <header className="sticky top-0 z-30 px-3 pt-3">
        <div className={`mx-auto flex items-center gap-8 rounded-full border px-4 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:px-5 ${scrolled ? "h-14 max-w-[1600px] border-stone-200 bg-surface/85 shadow-lift backdrop-blur-md" : "h-16 max-w-[1600px] border-transparent bg-transparent"}`}>
          <Link to="/" aria-label="HisabFlow home"><Logo /></Link>
          <nav className="hidden gap-7 md:flex" aria-label="Main">
            {LINKS.map(([to, text]) => <NavLink key={to} to={to} end className={navLink}>{text}</NavLink>)}
          </nav>
          <div className="ml-auto flex items-center gap-1.5">
            <button type="button" aria-label="Toggle theme" onClick={toggleTheme} className="inline-flex size-9 items-center justify-center rounded-full text-stone-600 transition-all duration-500 hover:rotate-45 hover:bg-stone-100">
              <Moon className="size-4 dark:hidden" /><Sun className="hidden size-4 dark:block" />
            </button>
            <div className={`hidden items-center gap-2 sm:flex ${ready ? "" : "invisible"}`}>
              {user ? <CtaLink to="/dashboard" className="h-10! pl-5! pr-4! text-[13px]!">Dashboard</CtaLink> : <>
                <Link to="/login" className="wipe mx-3 pb-0.5 text-[14px] text-stone-700 hover:text-stone-900">Log in</Link>
                <CtaLink to="/register" className="h-10! pl-5! pr-4! text-[13px]!">Get started</CtaLink>
              </>}
            </div>
            <button type="button" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)} className="inline-flex size-10 items-center justify-center rounded-full hover:bg-stone-100 md:hidden">
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>
        {open && (
          <nav className="mx-auto mt-2 max-w-[1600px] animate-pop rounded-3xl border border-stone-200 bg-surface p-6 shadow-pop md:hidden" aria-label="Mobile">
            <div className="stagger flex flex-col">
              {LINKS.map(([to, text]) => (
                <NavLink key={to} to={to} end className={({ isActive }) => `display border-b border-stone-200 py-3 text-[34px] ${isActive ? "text-stone-900" : "text-stone-500"}`}>{text}</NavLink>
              ))}
            </div>
            <div className="mt-6 flex gap-2 sm:hidden">
              {user ? <CtaLink to="/dashboard" className="flex-1">Dashboard</CtaLink> : <>
                <CtaLink to="/login" secondary className="flex-1">Log in</CtaLink>
                <CtaLink to="/register" className="flex-1">Get started</CtaLink>
              </>}
            </div>
          </nav>
        )}
      </header>

      <main className="-mt-[76px] flex flex-1 flex-col">
        <Outlet />
      </main>

      <footer className="overflow-hidden border-t border-stone-200">
        <Container className="grid gap-12 pb-10 pt-16 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-[14px] leading-relaxed text-stone-500">An honest ledger for households, freelancers and small businesses. Made in India, priced in rupees.</p>
          </div>
          {[
            ["Product", [["/pricing", "Pricing"], ["/faq", "FAQ"], [user ? "/dashboard" : "/login", user ? "Dashboard" : "Log in"]]],
            ["Company", [["/about", "About"], ["/contact", "Contact"]]],
            ["Start", [["/register", "Create account"], ["/forgot-password", "Reset password"]]],
          ].map(([title, items]) => (
            <div key={title}>
              <p className="eyebrow">{title}</p>
              <ul className="mt-4 space-y-2.5 text-[14px] text-stone-600">
                {items.map(([to, text]) => <li key={to}><Link to={to} className="wipe pb-0.5 hover:text-stone-900">{text}</Link></li>)}
              </ul>
            </div>
          ))}
        </Container>
        <Container>
          <Reveal>
            <p aria-hidden="true" className="display -mb-[0.22em] select-none whitespace-nowrap text-[min(18vw,290px)] leading-[0.8] text-stone-900">
              Hisab<em className="text-brand-600">flow</em><span className="text-coral">.</span>
            </p>
          </Reveal>
        </Container>
        <div className="relative border-t border-stone-200 bg-canvas">
          <Container className="flex flex-wrap justify-between gap-2 py-5 font-mono text-[11px] uppercase tracking-[0.1em] text-stone-500">
            <span>© {new Date().getFullYear()} HisabFlow</span>
            <span>Every entry balanced</span>
          </Container>
        </div>
      </footer>
    </div>
  );
};
