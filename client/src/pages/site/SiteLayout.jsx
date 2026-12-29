import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { ArrowUpRight, Menu, Moon, Sun, X } from "lucide-react";
import { Logo } from "../../components/layout/AppLayout.jsx";
import { toggleTheme } from "../../hooks/usePreferences.js";
import { useMagnetic, useReveal } from "../../hooks/useMotion.js";

const LINKS = [["/", "Home"], ["/pricing", "Pricing"], ["/about", "About"], ["/faq", "FAQ"], ["/contact", "Contact"]];

export const Container = ({ className = "", children }) => <div className={`mx-auto w-full max-w-[1320px] px-5 sm:px-8 ${className}`}>{children}</div>;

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

export const SectionHead = ({ eyebrow, title, children, className = "" }) => (
  <Reveal className={`mb-12 max-w-3xl ${className}`}>
    <p className="eyebrow flex items-center gap-3"><span className="h-px w-8 bg-stone-400" />{eyebrow}</p>
    <h2 className="display mt-4 text-[44px] text-stone-900 sm:text-[60px]">{title}</h2>
    {children && <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-stone-600">{children}</p>}
  </Reveal>
);

export const PageIntro = ({ eyebrow, title, children }) => (
  <section className="grain relative overflow-hidden border-b border-stone-200">
    <Container className="pb-16 pt-32 sm:pb-24 sm:pt-40">
      <p className="eyebrow flex animate-fade items-center gap-3"><span className="h-px w-8 bg-stone-400" />{eyebrow}</p>
      <SplitHeading lines={[title]} className="display mt-5 max-w-4xl text-[52px] text-stone-900 sm:text-[84px]" delay={80} />
      {children && <p className="mt-7 max-w-xl animate-rise text-[17px] leading-relaxed text-stone-600 [animation-delay:350ms]">{children}</p>}
    </Container>
    <span aria-hidden="true" className="display pointer-events-none absolute -bottom-10 right-4 select-none text-[220px] italic leading-none text-stone-200/70 sm:text-[320px]">{eyebrow?.[0]}</span>
  </section>
);

export const ClosingCta = () => {
  const user = useSelector((state) => state.auth.user);
  return (
    <section className="grain relative mt-auto overflow-hidden bg-night text-paper">
      <div aria-hidden="true" className="absolute inset-0 opacity-[0.07] [background-image:repeating-linear-gradient(to_bottom,transparent_0_47px,currentColor_47px_48px)]" />
      <Container className="relative py-24 sm:py-32">
        <Reveal>
          <p className="eyebrow text-paper/50!">Ready when you are</p>
          <h2 className="display mt-5 max-w-4xl text-[56px] sm:text-[104px]">Open a fresh page<br />in your <em className="text-mustard">hisab.</em></h2>
        </Reveal>
        <Reveal className="mt-10 flex flex-wrap items-center gap-4">
          <Link to={user ? "/dashboard" : "/register"} className="btn-roll inline-flex h-14 items-center gap-2 rounded-full bg-paper pl-7 pr-6 text-[15px] font-medium text-night transition-colors hover:bg-mustard">
            <span className="roll"><span>{user ? "Open dashboard" : "Create free account"}</span><span aria-hidden="true">{user ? "Open dashboard" : "Create free account"}</span></span>
            <ArrowUpRight className="arrow size-4" />
          </Link>
          <Link to="/contact" className="wipe pb-0.5 text-[15px] text-paper/70 hover:text-paper">or talk to us first</Link>
        </Reveal>
        <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.12em] text-paper/45">Free plan · No card needed · Cancel anytime</p>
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
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const navLink = ({ isActive }) => `wipe pb-0.5 text-[14px] transition-colors ${isActive ? "text-stone-900" : "text-stone-500 hover:text-stone-900"}`;

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <header className="sticky top-0 z-30 px-3 pt-3">
        <div className={`mx-auto flex items-center gap-8 rounded-full border px-4 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:px-5 ${scrolled ? "h-14 max-w-[1100px] border-stone-200 bg-surface/85 shadow-lift backdrop-blur-md" : "h-16 max-w-[1320px] border-transparent bg-transparent"}`}>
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
          <nav className="mx-auto mt-2 max-w-[1320px] animate-pop rounded-3xl border border-stone-200 bg-surface p-6 shadow-pop md:hidden" aria-label="Mobile">
            <div className="stagger flex flex-col">
              {LINKS.map(([to, text]) => (
                <NavLink key={to} to={to} end className={({ isActive }) => `display border-b border-stone-200 py-3 text-[34px] ${isActive ? "italic text-stone-900" : "text-stone-500"}`}>{text}</NavLink>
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
            <p aria-hidden="true" className="display -mb-[0.22em] select-none whitespace-nowrap text-[23vw] leading-[0.8] text-stone-900 lg:text-[300px]">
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
