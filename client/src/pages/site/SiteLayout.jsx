import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { Menu, Moon, Sun, X } from "lucide-react";
import { Logo } from "../../components/layout/AppLayout.jsx";
import { toggleTheme } from "../../hooks/usePreferences.js";
import { useReveal } from "../../hooks/useMotion.js";

const LINKS = [["/", "Home"], ["/pricing", "Pricing"], ["/about", "About"], ["/faq", "FAQ"], ["/contact", "Contact"]];

export const Container = ({ className = "", children }) => <div className={`mx-auto w-full max-w-[1600px] px-5 sm:px-8 ${className}`}>{children}</div>;

export const Reveal = ({ children, className = "" }) => {
  const [ref, visible] = useReveal();
  return <div ref={ref} className={`reveal ${visible ? "is-visible" : ""} ${className}`}>{children}</div>;
};

export const CtaLink = ({ to, children, secondary, className = "" }) => (
  <Link to={to} className={`inline-flex h-10 items-center justify-center rounded-md px-5 text-sm font-medium transition-colors ${secondary ? "border border-stone-300 bg-surface text-stone-800 hover:bg-stone-50" : "bg-brand-600 text-white hover:bg-brand-500"} ${className}`}>
    {children}
  </Link>
);

export const SectionHead = ({ eyebrow, title, children }) => (
  <Reveal className="mb-8 max-w-2xl">
    <p className="eyebrow">{eyebrow}</p>
    <h2 className="mt-1.5 text-2xl font-semibold leading-tight text-stone-900 sm:text-3xl">{title}</h2>
    {children && <p className="mt-3 text-[15px] leading-relaxed text-stone-600">{children}</p>}
  </Reveal>
);

export const PageIntro = ({ eyebrow, title, children }) => (
  <section className="border-b border-stone-200 bg-surface">
    <Container className="py-12 sm:py-16">
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="mt-2 max-w-3xl text-3xl font-semibold leading-tight text-stone-900 sm:text-4xl">{title}</h1>
      {children && <p className="mt-4 max-w-2xl text-base leading-relaxed text-stone-600">{children}</p>}
    </Container>
  </section>
);

export const ClosingCta = () => {
  const user = useSelector((state) => state.auth.user);
  return (
    <section className="mt-auto border-t border-stone-200 bg-surface">
      <Container className="flex flex-col items-start justify-between gap-5 py-10 md:flex-row md:items-center">
        <div>
          <h2 className="text-2xl font-semibold text-stone-900">Start with the Free plan.</h2>
          <p className="mt-1 text-sm text-stone-600">Set up your first account in a few minutes. No card needed.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <CtaLink to={user ? "/dashboard" : "/register"}>{user ? "Open dashboard" : "Create free account"}</CtaLink>
          <CtaLink to="/contact" secondary>Talk to us</CtaLink>
        </div>
      </Container>
    </section>
  );
};

export const SiteLayout = () => {
  const { user, ready } = useSelector((state) => state.auth);
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
    const page = LINKS.find(([to]) => to === pathname)?.[1];
    document.title = pathname === "/" ? "HisabFlow · Bookkeeping for homes and small businesses" : `${page || "Page"} · HisabFlow`;
  }, [pathname]);

  const navLink = ({ isActive }) => `text-sm transition-colors ${isActive ? "font-semibold text-stone-900" : "text-stone-600 hover:text-stone-900"}`;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-surface">
        <Container className="flex h-14 items-center gap-8">
          <Link to="/"><Logo /></Link>
          <nav className="hidden gap-6 md:flex" aria-label="Main">
            {LINKS.map(([to, text]) => <NavLink key={to} to={to} end className={navLink}>{text}</NavLink>)}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" aria-label="Toggle theme" onClick={toggleTheme} className="inline-flex size-9 items-center justify-center rounded-md text-stone-600 hover:bg-stone-100">
              <Moon className="size-4 dark:hidden" /><Sun className="hidden size-4 dark:block" />
            </button>
            <div className={`hidden items-center gap-2 sm:flex ${ready ? "" : "invisible"}`}>
              {user ? <CtaLink to="/dashboard" className="h-9! px-4!">Dashboard</CtaLink> : <>
                <Link to="/login" className="px-3 text-sm text-stone-700 hover:text-stone-900">Log in</Link>
                <CtaLink to="/register" className="h-9! px-4!">Get started</CtaLink>
              </>}
            </div>
            <button type="button" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)} className="inline-flex size-9 items-center justify-center rounded-md hover:bg-stone-100 md:hidden">
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </Container>
        {open && (
          <nav className="border-t border-stone-200 md:hidden" aria-label="Mobile">
            <Container className="flex flex-col gap-4 py-5">
              {LINKS.map(([to, text]) => <NavLink key={to} to={to} end className={navLink}>{text}</NavLink>)}
              <div className="flex gap-2 border-t border-stone-200 pt-4 sm:hidden">
                {user ? <CtaLink to="/dashboard" className="flex-1">Dashboard</CtaLink> : <>
                  <CtaLink to="/login" secondary className="flex-1">Log in</CtaLink>
                  <CtaLink to="/register" className="flex-1">Get started</CtaLink>
                </>}
              </div>
            </Container>
          </nav>
        )}
      </header>

      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>

      <footer className="border-t border-stone-200">
        <Container className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <Logo />
            <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-stone-500">Bookkeeping for households, freelancers and small businesses.</p>
          </div>
          <div>
            <p className="eyebrow">Product</p>
            <ul className="mt-3 space-y-2 text-[13px] text-stone-600">
              <li><Link to="/pricing" className="hover:text-stone-900">Pricing</Link></li>
              <li><Link to="/faq" className="hover:text-stone-900">FAQ</Link></li>
              <li><Link to={user ? "/dashboard" : "/login"} className="hover:text-stone-900">{user ? "Dashboard" : "Log in"}</Link></li>
            </ul>
          </div>
          <div>
            <p className="eyebrow">Company</p>
            <ul className="mt-3 space-y-2 text-[13px] text-stone-600">
              <li><Link to="/about" className="hover:text-stone-900">About</Link></li>
              <li><Link to="/contact" className="hover:text-stone-900">Contact</Link></li>
            </ul>
          </div>
        </Container>
        <Container className="border-t border-stone-200 py-5 text-xs text-stone-500">© {new Date().getFullYear()} HisabFlow. All rights reserved.</Container>
      </footer>
    </div>
  );
};
