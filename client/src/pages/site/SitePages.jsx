import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { ArrowUpRight, Check, Plus } from "lucide-react";
import { ClosingCta, Container, CtaLink, PageIntro, Reveal, Scribble, SectionHead } from "./SiteLayout.jsx";
import { FAQS } from "./faqData.js";
import { CycleToggle, PlanCards, PlanComparison } from "../../components/plans/Pricing.jsx";
import { AppForm } from "../../components/forms/FormFields.jsx";
import { SearchInput } from "../../components/forms/Field.jsx";
import { Button, EmptyState, Spinner } from "../../components/common/ui.jsx";
import { publicApi } from "../../features/subscriptions/subscriptionSlice.js";
import { useLoader } from "../../hooks/useApp.js";
import { useCountUp, useReveal, useScrollProgress, useTilt } from "../../hooks/useMotion.js";
import { emailField } from "../auth/AuthShell.jsx";

const inr = (n) => n.toLocaleString("en-IN");

const FaqList = ({ items }) => (
  <div className="border-t border-stone-300">
    {items.map(([question, answer], i) => (
      <details key={question} className="group border-b border-stone-300">
        <summary className="flex cursor-pointer list-none items-baseline gap-5 py-5 text-[17px] text-stone-900 transition-colors hover:text-brand-600 [&::-webkit-details-marker]:hidden">
          <span className="font-mono text-[11px] text-stone-400">{String(i + 1).padStart(2, "0")}</span>
          <span className="flex-1">{question}</span>
          <span className="flex size-8 shrink-0 items-center justify-center self-center rounded-full border border-stone-300 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-open:rotate-[135deg] group-open:border-stone-900 group-open:bg-stone-900 group-open:text-canvas">
            <Plus className="size-4" />
          </span>
        </summary>
        <p className="max-w-2xl animate-rise pb-6 pl-9 text-[15px] leading-relaxed text-stone-600">{answer}</p>
      </details>
    ))}
  </div>
);

const PricingSection = ({ compare }) => {
  const user = useSelector((state) => state.auth.user);
  const { data, error, reload } = useLoader(publicApi.plans, []);
  const [cycle, setCycle] = useState("monthly");
  if (error) return <EmptyState title="Plans could not be loaded"><Button variant="secondary" className="mt-3" onClick={reload}>Try again</Button></EmptyState>;
  if (!data) return <Spinner />;
  return (
    <>
      <div className="mb-8"><CycleToggle value={cycle} onChange={setCycle} plans={data.plans} /></div>
      <Reveal stagger>
        <PlanCards plans={data.plans} cycle={cycle} features={data.features} highlight="pro" action={(plan) => (
          <CtaLink className="w-full" secondary={plan.code !== "pro"} to={user ? `/subscription?plan=${plan.code}&cycle=${cycle}` : "/register"}>
            {plan.price === 0 ? "Start for free" : `Choose ${plan.name}`}
          </CtaLink>
        )} />
      </Reveal>
      {compare && (
        <div className="mt-24">
          <h2 className="display mb-8 text-[44px] text-stone-900">Compare, line by line</h2>
          <PlanComparison plans={data.plans} features={data.features} />
        </div>
      )}
    </>
  );
};

/* ---------- Hero ledger ---------- */

const LEDGER = [
  ["01 Dec", "Salary — Kapoor & Sons", "Income", 90000],
  ["03 Dec", "House rent", "Expense", -25000],
  ["05 Dec", "Car loan EMI · 14/60", "Loan", -9610],
  ["09 Dec", "BESCOM electricity", "Bill", -1840],
  ["12 Dec", "Invoice #108 paid", "Business", 32000],
  ["14 Dec", "Groceries, More Supermarket", "Expense", -6400],
];

const HeroLedger = () => {
  const tilt = useTilt(5);
  const balance = useCountUp(464760, 2600);
  return (
    <div className="relative mx-auto mb-16 w-full max-w-[540px] lg:mx-0">
      {/* Sticky note */}
      <div className="float-slow absolute -right-3 -top-8 z-20 w-44 rotate-[5deg] animate-rise rounded-sm bg-mustard p-4 font-mono text-[11px] leading-relaxed text-stone-900 shadow-lift [animation-delay:1.6s] sm:-right-8">
        <span className="absolute -top-2 left-1/2 h-4 w-12 -translate-x-1/2 rotate-[-3deg] bg-white/50" />
        <p className="uppercase tracking-wider opacity-70">Reminder</p>
        <p className="mt-1 text-[13px] font-medium">Card bill due<br />in 3 days — ₹18,240</p>
      </div>

      <div ref={tilt} className="relative z-10 animate-sheet [animation-delay:200ms]">
        <div className="absolute inset-0 translate-x-3 translate-y-3 rounded-2xl border border-stone-300 bg-stone-100" aria-hidden="true" />
        <div className="ruled relative overflow-hidden rounded-2xl border border-stone-300 bg-surface shadow-pop" aria-hidden="true">
          <span className="absolute inset-y-0 left-[74px] w-px bg-coral/40" />
          <div className="flex items-end justify-between border-b-2 border-stone-900 px-6 pb-3 pt-5">
            <div>
              <p className="eyebrow">Ledger · Savings A/c</p>
              <p className="display mt-1 text-[26px] text-stone-900">December 2026</p>
            </div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-stone-400">Folio 12</p>
          </div>
          <ul className="px-6 text-[13px]">
            {LEDGER.map(([date, name, type, amount], i) => (
              <li key={name} className="ink-row flex h-8 items-center gap-4" style={{ animationDelay: `${700 + i * 220}ms` }}>
                <span className="w-[50px] shrink-0 font-mono text-[11px] text-stone-400">{date}</span>
                <span className="min-w-0 flex-1 truncate text-stone-800">{name}</span>
                <span className="hidden font-mono text-[10px] uppercase tracking-wider text-stone-400 sm:inline">{type}</span>
                <span className={`w-20 text-right tabular-nums ${amount > 0 ? "text-brand-600" : "text-stone-800"}`}>{amount > 0 ? "+" : "−"}{inr(Math.abs(amount))}</span>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex items-end justify-between border-t-2 border-double border-stone-900 px-6 py-5">
            <div>
              <p className="eyebrow">Closing balance</p>
              <p className="mt-1 text-[30px] font-medium leading-none tracking-tight text-stone-900 tabular-nums">₹{inr(balance)}</p>
            </div>
            <div className="stamp flex size-[84px] rotate-[-12deg] flex-col items-center justify-center rounded-full border-2 border-coral text-coral">
              <span className="font-mono text-[9px] uppercase tracking-[0.2em]">Dec · 26</span>
              <span className="display text-[22px] italic leading-none">Balanced</span>
              <Check className="size-3.5" />
            </div>
          </div>
        </div>
      </div>

      {/* Budget chip */}
      <div className="absolute -bottom-24 left-2 z-20 w-56 animate-rise rounded-xl border border-stone-200 bg-surface p-4 shadow-lift [animation-delay:2s] sm:-left-10">
        <div className="flex items-baseline justify-between text-[12px]">
          <span className="font-medium text-stone-800">Groceries budget</span>
          <span className="font-mono text-stone-500">72%</span>
        </div>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-stone-100">
          <div className="h-full w-[72%] origin-left animate-grow-x rounded-full bg-brand-500 [animation-delay:2.2s]" />
        </div>
        <p className="mt-2 font-mono text-[10px] text-stone-500">₹6,400 of ₹9,000 · 17 days left</p>
      </div>
    </div>
  );
};

const TICKER = ["Salary credited +₹90,000", "EMI 14 of 60 paid", "Rent −₹25,000", "Invoice #108 settled", "Budget alert · Dining 92%", "SIP −₹5,000", "Card due in 3 days", "Transfer to wallet ₹2,000", "Goal · Goa trip 64%", "Electricity bill paid"];

const Ticker = () => (
  <div className="overflow-hidden bg-night py-3.5 text-paper" aria-hidden="true">
    <div className="marquee">
      {[...TICKER, ...TICKER].map((t, i) => (
        <span key={i} className="flex items-center gap-6 px-6 font-mono text-[12px] uppercase tracking-[0.12em]">
          {t}<span className="size-1.5 rounded-full bg-coral" />
        </span>
      ))}
    </div>
  </div>
);

/* ---------- Scroll-lit statement ---------- */

const STATEMENT = "Most people keep their money in pieces — a banking app, a notebook of loans, a spreadsheet of bills and an alarm for the EMI. Each piece is right. None of them shows the whole picture. HisabFlow puts every piece into one ledger.";

const ScrollStatement = () => {
  const [ref, progress] = useScrollProgress();
  const words = STATEMENT.split(" ");
  const lit = Math.max(0, Math.min(1, (progress - 0.2) / 0.4)) * words.length;
  const highlight = new Set(["one", "ledger."]);
  return (
    <section ref={ref} className="py-28 sm:py-40">
      <Container>
        <p className="eyebrow mb-8 flex items-center gap-3"><span className="h-px w-8 bg-stone-400" />The problem</p>
        <p className="display max-w-5xl text-[36px] leading-[1.12] sm:text-[58px]">
          {words.map((w, i) => (
            <span key={i} className={`transition-colors duration-300 ${i < lit ? (highlight.has(w) ? "italic text-brand-600" : "text-stone-900") : "text-stone-300"}`}>{w} </span>
          ))}
        </p>
      </Container>
    </section>
  );
};

/* ---------- Sticky module tour ---------- */

const AccountsVisual = () => (
  <div className="relative h-full w-full scale-[0.62] sm:scale-90 xl:scale-100">
    {[["HDFC Savings", "Bank", "₹4,64,760", "bg-night text-paper", "-rotate-[9deg] -translate-x-36 translate-y-4"], ["Cash in hand", "Cash", "₹8,450", "bg-mustard text-night", "-translate-y-8"], ["ICICI Amazon Pay", "Credit card", "−₹18,240", "bg-coral text-white", "rotate-[9deg] translate-x-36 translate-y-4"]].map(([name, kind, amount, tone, pose], i) => (
      <div key={name} className={`absolute left-1/2 top-1/2 -ml-28 -mt-[72px] h-36 w-56 animate-deal rounded-2xl p-5 shadow-pop transition-transform duration-500 hover:-translate-y-12 hover:rotate-0 ${tone} ${pose}`} style={{ animationDelay: `${i * 140}ms` }}>
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] opacity-70">{kind}</p>
        <p className="mt-1 text-[14px] font-medium">{name}</p>
        <p className="display absolute bottom-4 left-5 text-[32px]">{amount}</p>
      </div>
    ))}
  </div>
);

const CalendarVisual = () => {
  const dues = { 3: "Rent", 5: "EMI", 9: "Power", 18: "Card", 22: "SIP", 28: "Wi-Fi" };
  return (
    <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-surface p-5 shadow-lift">
      <div className="mb-4 flex items-baseline justify-between"><p className="display text-[26px]">January</p><p className="font-mono text-[11px] text-stone-500">6 payments due</p></div>
      <div className="grid grid-cols-7 gap-1.5 text-center font-mono text-[11px]">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i} className="pb-1 text-stone-400">{d}</span>)}
        {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
          <span key={d} className={`relative flex aspect-square animate-pop items-center justify-center rounded-lg ${dues[d] ? (d === 18 ? "bg-coral text-white" : "bg-stone-900 text-canvas") : "text-stone-600"}`} style={{ animationDelay: `${d * 18}ms` }} title={dues[d]}>
            {d}
          </span>
        ))}
      </div>
      <p className="mt-4 rounded-lg bg-stone-50 px-3 py-2 text-[12px] text-stone-600"><span className="mr-1.5 inline-block size-2 rounded-full bg-coral" />Credit card due on the 18th — reminder set</p>
    </div>
  );
};

const LoanVisual = () => {
  const months = Array.from({ length: 12 }, (_, i) => ({ interest: 42 - i * 2.6, principal: 58 + i * 2.6 }));
  return (
    <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-surface p-6 shadow-lift">
      <div className="flex items-baseline justify-between"><p className="display text-[26px]">Car loan · ₹9,610/mo</p></div>
      <p className="mt-1 font-mono text-[11px] text-stone-500">Each EMI, split into principal and interest</p>
      <div className="mt-6 flex h-44 items-end gap-2">
        {months.map((m, i) => (
          <div key={i} className="flex h-full flex-1 origin-bottom animate-grow-y flex-col justify-end gap-0.5" style={{ animationDelay: `${i * 50}ms` }}>
            <div className="rounded-t-sm bg-coral/80" style={{ height: `${m.interest}%` }} />
            <div className="rounded-b-sm bg-stone-900" style={{ height: `${m.principal}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-4 flex gap-5 font-mono text-[11px] text-stone-600">
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-stone-900" />Principal</span>
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-coral/80" />Interest</span>
      </div>
    </div>
  );
};

const ForecastVisual = () => (
  <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-surface p-6 shadow-lift">
    <p className="display text-[26px]">Next 90 days</p>
    <p className="mt-1 font-mono text-[11px] text-stone-500">Forecast from scheduled payments and usual spending</p>
    <svg viewBox="0 0 300 140" className="mt-5 w-full overflow-visible">
      {[35, 70, 105].map((y) => <line key={y} x1="0" x2="300" y1={y} y2={y} stroke="var(--color-stone-200)" strokeDasharray="3 4" />)}
      <path d="M0 90 C 30 70, 50 95, 80 75 S 130 40, 160 58 S 220 30, 250 36 S 285 18, 300 22" fill="none" stroke="var(--color-stone-900)" strokeWidth="2.5" strokeLinecap="round" pathLength="1" className="[stroke-dasharray:1] [stroke-dashoffset:1] [animation:draw_1.8s_0.2s_var(--ease-out-quart)_forwards]" />
      <path d="M160 58 S 220 30, 250 36 S 285 18, 300 22 L300 140 L160 140 Z" fill="var(--color-brand-500)" opacity="0.1" className="animate-fade [animation-delay:1.2s]" />
      <circle cx="300" cy="22" r="5" fill="var(--color-coral)" className="animate-pop [animation-delay:1.8s]" />
    </svg>
    <div className="mt-4 flex items-baseline justify-between border-t border-stone-200 pt-4">
      <span className="text-[13px] text-stone-600">Expected on 31 Mar</span>
      <span className="text-[22px] font-medium tabular-nums">₹5,82,300</span>
    </div>
  </div>
);

const TOUR = [
  ["Money", "Every account, one balance sheet.", "Bank, cash, wallets and credit cards side by side. Transfers between your own accounts are never counted as spending.", AccountsVisual],
  ["Obligations", "Never be surprised by a due date.", "Bills, EMIs and card dues land on a calendar, and reminders arrive a few days before each one.", CalendarVisual],
  ["Loans", "See where every EMI really goes.", "Principal and interest for each instalment, with partial payments, prepayments and what they change.", LoanVisual],
  ["Planning", "Know next month before it starts.", "Budgets by category, savings goals and a cash-flow forecast built from what you already owe.", ForecastVisual],
];

const ModuleTour = () => {
  const [active, setActive] = useState(0);
  const panels = useRef([]);
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setActive(Number(e.target.dataset.index)); });
    }, { rootMargin: "-45% 0px -45% 0px" });
    panels.current.forEach((p) => p && observer.observe(p));
    return () => observer.disconnect();
  }, []);
  const Visual = TOUR[active][3];

  return (
    <section className="border-t border-stone-200">
      <Container className="pt-24">
        <SectionHead eyebrow="What's inside" title={<>Four books, <em>one</em> shelf.</>}>Start with the basics and add planning and business tools as you grow.</SectionHead>
      </Container>
      <Container className="grid grid-cols-[minmax(0,1fr)] gap-10 pb-24 lg:grid-cols-2 lg:gap-20">
        <div>
          {TOUR.map(([tag, title, text], i) => (
            <div key={tag} ref={(el) => { panels.current[i] = el; }} data-index={i} className="flex min-h-[48vh] flex-col justify-center border-b border-stone-200 py-10 last:border-0 lg:min-h-[70vh]">
              <p className={`font-mono text-[12px] tracking-[0.1em] transition-colors duration-500 ${active === i ? "text-coral" : "text-stone-400"}`}>{String(i + 1).padStart(2, "0")} / {tag.toUpperCase()}</p>
              <h3 className={`display mt-4 text-[40px] transition-colors duration-500 sm:text-[52px] ${active === i ? "text-stone-900" : "text-stone-300"}`}>{title}</h3>
              <p className={`mt-4 max-w-md text-[16px] leading-relaxed transition-all duration-700 ${active === i ? "text-stone-600 opacity-100" : "text-stone-400 opacity-60"}`}>{text}</p>
              <div className="mt-8 flex h-[340px] items-center justify-center lg:hidden">{(() => { const V = TOUR[i][3]; return <V />; })()}</div>
            </div>
          ))}
        </div>
        <div className="hidden lg:block">
          <div className="grain sticky top-24 flex h-[calc(100vh-8rem)] max-h-[640px] items-center justify-center overflow-hidden rounded-3xl border border-stone-200 bg-stone-100 p-10">
            <span className="display absolute left-6 top-4 text-[120px] italic leading-none text-stone-200">{String(active + 1).padStart(2, "0")}</span>
            <div key={active} className="relative flex h-full w-full animate-sheet items-center justify-center"><Visual /></div>
            <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 gap-2">
              {TOUR.map((_, i) => <span key={i} className={`h-1.5 rounded-full transition-all duration-500 ${active === i ? "w-8 bg-stone-900" : "w-1.5 bg-stone-300"}`} />)}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
};

/* ---------- Index of benefits ---------- */

const BENEFITS = [
  ["Know where your money is", "A balance sheet that shows what you own and what you owe, updated with every entry."],
  ["Stop missing payments", "Reminders before every bill, EMI and card due date."],
  ["Understand your loans", "See what a prepayment saves before you make it."],
  ["Spend with a plan", "Monthly budgets by category, with an alert before you go over."],
  ["Get paid by customers", "Send invoices, record payments and see who still owes you."],
  ["Share with the right people", "Invite family, staff or your accountant with only the access they need."],
];

const BenefitIndex = () => (
  <section className="bg-surface">
    <Container className="py-24">
      <div className="grid gap-12 lg:grid-cols-[1fr_1.6fr]">
        <SectionHead eyebrow="Why people switch" title={<>Less guessing.<br /><em>More knowing.</em></>} className="lg:sticky lg:top-28 lg:self-start" />
        <Reveal stagger as="ol" className="border-t border-stone-300">
          {BENEFITS.map(([title, text], i) => (
            <li key={title} className="group relative grid grid-cols-[48px_1fr] items-baseline gap-x-4 overflow-hidden border-b border-stone-300 py-7 sm:grid-cols-[64px_1fr_1fr]">
              <span className="absolute inset-0 origin-bottom scale-y-0 bg-stone-900 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-y-100" aria-hidden="true" />
              <span className="relative font-mono text-[12px] text-stone-400 transition-colors group-hover:text-coral">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="display relative text-[28px] text-stone-900 transition-all duration-500 group-hover:translate-x-2 group-hover:text-canvas sm:text-[32px]">{title}</h3>
              <p className="relative col-start-2 mt-2 text-[14px] leading-relaxed text-stone-600 transition-colors group-hover:text-stone-300 sm:col-start-3 sm:mt-0">{text}</p>
            </li>
          ))}
        </Reveal>
      </div>
    </Container>
  </section>
);

/* ---------- Steps ---------- */

const STEPS = [
  ["Add your accounts", "Enter each bank, cash or card account with its opening balance."],
  ["Record what happens", "Log income and expenses, add bills and loans, or import a CSV."],
  ["Review and decide", "The dashboard and reports show how the month is really going."],
];

const Steps = () => {
  const [ref, visible] = useReveal();
  return (
    <section>
      <Container className="py-24">
        <SectionHead eyebrow="How it works" title={<>Set up over <em>one cup</em> of chai.</>} />
        <div ref={ref} className="relative grid gap-12 md:grid-cols-3 md:gap-8">
          <span aria-hidden="true" className={`absolute left-0 right-0 top-[38px] hidden h-px origin-left bg-stone-900 transition-transform duration-[1600ms] ease-[cubic-bezier(0.22,1,0.36,1)] md:block ${visible ? "scale-x-100" : "scale-x-0"}`} />
          {STEPS.map(([title, text], i) => (
            <div key={title} className={`relative transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] ${visible ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"}`} style={{ transitionDelay: `${300 + i * 250}ms` }}>
              <span className="display relative z-10 inline-flex size-[76px] items-center justify-center rounded-full border border-stone-900 bg-canvas text-[38px] italic text-stone-900">{i + 1}</span>
              <h3 className="mt-6 text-[19px] font-medium tracking-tight text-stone-900">{title}</h3>
              <p className="mt-2 max-w-xs text-[15px] leading-relaxed text-stone-600">{text}</p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
};

/* ---------- Home ---------- */

export const HomePage = () => {
  const user = useSelector((state) => state.auth.user);
  return (
    <>
      <section className="grain relative overflow-hidden">
        <Container className="grid grid-cols-[minmax(0,1fr)] items-center gap-20 pb-28 pt-28 lg:grid-cols-[1.15fr_1fr] lg:gap-12 lg:pb-36 lg:pt-36">
          <div>
            <p className="eyebrow flex animate-fade items-center gap-3"><span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-coral opacity-60" /><span className="relative inline-flex size-2 rounded-full bg-coral" /></span>Bookkeeping for homes &amp; small businesses</p>
            <h1 className="display mt-7 text-[60px] text-stone-900 sm:text-[92px] xl:text-[108px]">
              <span className="split-line"><span>Every rupee,</span></span><br />
              <span className="split-line" style={{ paddingBottom: "0.25em", marginBottom: "-0.25em" }}><span style={{ animationDelay: "120ms" }}><Scribble><em>accounted</em></Scribble> for.</span></span>
            </h1>
            <p className="mt-8 max-w-[480px] animate-rise text-[18px] leading-relaxed text-stone-600 [animation-delay:400ms]">Accounts, bills, loans, budgets and invoices in a single honest ledger — so you always know what came in, what went out and what's due next.</p>
            <div className="mt-10 flex animate-rise flex-wrap items-center gap-3 [animation-delay:550ms]">
              <CtaLink to={user ? "/dashboard" : "/register"}>{user ? "Open dashboard" : "Start for free"}</CtaLink>
              <CtaLink to="/pricing" secondary>See pricing</CtaLink>
            </div>
            <dl className="mt-14 grid max-w-md animate-fade grid-cols-3 gap-6 border-t border-stone-300 pt-6 [animation-delay:800ms]">
              {[["₹0", "to start"], ["4", "modules"], ["2 min", "to set up"]].map(([n, l]) => (
                <div key={l}><dt className="display text-[34px] text-stone-900">{n}</dt><dd className="font-mono text-[10px] uppercase tracking-[0.12em] text-stone-500">{l}</dd></div>
              ))}
            </dl>
          </div>
          <HeroLedger />
        </Container>
      </section>

      <Ticker />
      <ScrollStatement />
      <ModuleTour />
      <BenefitIndex />
      <Steps />

      <section className="border-t border-stone-200">
        <Container className="py-24">
          <SectionHead eyebrow="Pricing" title={<>Plans that grow <em>with you.</em></>}>Pay monthly, or choose yearly and save.</SectionHead>
          <PricingSection />
          <p className="mt-10 text-[15px]"><Link to="/pricing" className="group inline-flex items-center gap-1.5 font-medium text-stone-900"><span className="wipe pb-0.5">Compare every feature</span><ArrowUpRight className="size-4 transition-transform duration-300 group-hover:rotate-45" /></Link></p>
        </Container>
      </section>

      <section className="border-t border-stone-200">
        <Container className="grid gap-12 py-24 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <SectionHead eyebrow="FAQ" title={<>Asked <em>often.</em></>} className="mb-6!" />
            <Link to="/faq" className="group inline-flex items-center gap-1.5 text-[15px] font-medium text-stone-900"><span className="wipe pb-0.5">Read all questions</span><ArrowUpRight className="size-4 transition-transform duration-300 group-hover:rotate-45" /></Link>
          </div>
          <FaqList items={[FAQS[0].items[0], FAQS[1].items[0], FAQS[1].items[1], FAQS[2].items[0], FAQS[3].items[0]]} />
        </Container>
      </section>
      <ClosingCta />
    </>
  );
};

/* ---------- Other pages ---------- */

export const PricingPage = () => (
  <>
    <PageIntro eyebrow="Pricing" title="Simple plans, honest prices.">Every plan includes core bookkeeping. Higher plans add capacity and more tools.</PageIntro>
    <Container className="py-20"><PricingSection compare /></Container>
    <Container className="grid gap-12 pb-24 lg:grid-cols-[1fr_1.6fr]">
      <h2 className="display text-[44px] text-stone-900">Billing <em>questions</em></h2>
      <FaqList items={FAQS[1].items} />
    </Container>
    <ClosingCta />
  </>
);

const PRINCIPLES = [
  ["Records you can trust", "Entries are never silently changed. Corrections are recorded as reversals, so every balance can be traced back."],
  ["Plain language", "Finance software shouldn't need an accounting degree. Each screen says what it does and what it affects."],
  ["Built for rupees", "Amounts, number formatting and everyday categories follow how money is handled in India."],
  ["Shared when you want", "Invite family, staff or your accountant with only the access they need."],
];

export const AboutPage = () => (
  <>
    <PageIntro eyebrow="About" title="Bookkeeping people actually keep up with.">Hisab means account, or reckoning. HisabFlow makes keeping that account simple enough to do every week.</PageIntro>
    <Container className="grid gap-12 py-24 lg:grid-cols-[1fr_1.6fr]">
      <Reveal><p className="eyebrow">Why we built it</p><p className="display mt-4 text-[44px] leading-[1.05] text-stone-900">A notebook, a spreadsheet and an alarm <em>aren't a system.</em></p></Reveal>
      <Reveal className="max-w-2xl space-y-6 text-[17px] leading-relaxed text-stone-700">
        <p><span className="display float-left mr-3 mt-1 text-[78px] leading-[0.75] text-brand-600">M</span>ost people track money in pieces: a banking app, a notebook for loans, a spreadsheet for bills and a phone reminder for EMIs. Each piece is correct on its own, but none of them shows the whole picture.</p>
        <p>HisabFlow puts those pieces into one ledger. A bill payment updates the bill and the account together. An EMI payment splits into principal and interest. A transfer between your own accounts isn't counted as spending.</p>
        <p>The same system works for a household and for a small business, with separate workspaces when you need both.</p>
      </Reveal>
    </Container>
    <section className="border-y border-stone-200 bg-surface">
      <Container className="py-24">
        <SectionHead eyebrow="Principles" title={<>What we <em>care</em> about.</>} />
        <Reveal stagger className="grid gap-px overflow-hidden rounded-2xl border border-stone-200 bg-stone-200 md:grid-cols-2">
          {PRINCIPLES.map(([title, text], i) => (
            <div key={title} className="group bg-surface p-8 transition-colors duration-500 hover:bg-stone-50">
              <p className="font-mono text-[11px] text-coral">§ {i + 1}</p>
              <h3 className="display mt-3 text-[30px] text-stone-900 transition-transform duration-500 group-hover:translate-x-1">{title}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-stone-600">{text}</p>
            </div>
          ))}
        </Reveal>
      </Container>
    </section>
    <Container className="py-24">
      <SectionHead eyebrow="Who it's for" title={<>Three kinds of <em>keepers.</em></>} />
      <Reveal stagger className="grid gap-5 md:grid-cols-3">
        {[["Households", "Track spending, manage loans and save toward shared goals.", "bg-mustard text-stone-900"], ["Freelancers", "Separate work income from personal spending and plan for uneven months.", "bg-brand-600 text-white"], ["Small businesses", "Invoice customers, pay suppliers on time and work with your team.", "bg-stone-900 text-canvas"]].map(([t, d, tone]) => (
          <div key={t} className={`flex min-h-64 flex-col justify-between rounded-2xl p-7 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-2 hover:rotate-[-1deg] ${tone}`}>
            <h3 className="display text-[40px]">{t}</h3>
            <p className="text-[15px] leading-relaxed opacity-85">{d}</p>
          </div>
        ))}
      </Reveal>
    </Container>
    <ClosingCta />
  </>
);

export const FaqPage = () => {
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const groups = FAQS.map((g) => ({ ...g, items: g.items.filter(([q, a]) => !term || `${q} ${a}`.toLowerCase().includes(term)) })).filter((g) => g.items.length);
  return (
    <>
      <PageIntro eyebrow="FAQ" title="Questions, answered plainly.">About getting started, plans, features and how your data is handled.</PageIntro>
      <Container className="py-20">
        <SearchInput className="mb-16 max-w-md" placeholder="Search questions" aria-label="Search questions" value={query} onChange={(e) => setQuery(e.target.value)} />
        {groups.length === 0 && <EmptyState title="No matching questions"><Link to="/contact" className="link">Ask us directly</Link></EmptyState>}
        <div className="space-y-20">
          {groups.map((g) => (
            <Reveal key={g.group} className="grid gap-6 lg:grid-cols-[1fr_2.2fr]">
              <h2 className="display text-[36px] text-stone-900 lg:sticky lg:top-28 lg:self-start">{g.group}</h2>
              <FaqList items={g.items} />
            </Reveal>
          ))}
        </div>
      </Container>
      <ClosingCta />
    </>
  );
};

export const ContactPage = () => {
  const user = useSelector((state) => state.auth.user);
  const [sent, setSent] = useState(false);
  return (
    <>
      <PageIntro eyebrow="Contact" title="Write to us. A person replies.">Questions about HisabFlow, help with your account or choosing a plan.</PageIntro>
      <Container className="grid gap-14 py-20 lg:grid-cols-[1fr_1.5fr]">
        <Reveal stagger className="space-y-0 border-t border-stone-300">
          {[["Sales", "Help choosing the right plan for your household or team."], ["Support", "Trouble signing in or something that doesn't look right."], ["Billing", "Questions about your subscription or billing cycle."]].map(([t, d]) => (
            <div key={t} className="border-b border-stone-300 py-6">
              <h2 className="display text-[30px] text-stone-900">{t}</h2>
              <p className="mt-1 text-[15px] text-stone-600">{d}</p>
            </div>
          ))}
          <p className="pt-6 text-[15px] text-stone-600">Looking for a quick answer? Try the <Link to="/faq" className="link">FAQ</Link>.</p>
        </Reveal>
        <Reveal className="ruled relative rounded-3xl border border-stone-300 bg-surface p-7 shadow-pop sm:p-10">
          {sent ? (
            <div className="py-12 text-center" role="status">
              <div className="stamp mx-auto mb-6 flex size-24 rotate-[-10deg] items-center justify-center rounded-full border-2 border-coral text-coral [animation-delay:0s]"><span className="display text-[26px] italic">Sent</span></div>
              <h2 className="display text-[40px] text-stone-900">Thanks — it's with us.</h2>
              <p className="mt-2 text-[15px] text-stone-600">We'll reply to the email address you gave.</p>
              <Button variant="secondary" className="mt-8" onClick={() => setSent(false)}>Send another message</Button>
            </div>
          ) : (
            <>
              <p className="display mb-8 text-[32px] text-stone-900">Dear HisabFlow,</p>
              <AppForm key={user?.id || "guest"} block submitLabel="Send message" success="Message sent"
                defaults={{ name: user?.name || "", email: user?.email || "" }}
                fields={[
                  { name: "name", label: "Name", autoComplete: "name", pattern: /^.{2,60}$/, patternMessage: "Enter your name" },
                  { ...emailField, full: false },
                  { name: "topic", label: "Topic", type: "select", default: "general", full: true, options: [["general", "General question"], ["sales", "Sales and plans"], ["support", "Support"], ["billing", "Billing"]].map(([value, label]) => ({ value, label })) },
                  { name: "message", label: "Message", type: "textarea", rows: 6, full: true, pattern: /^[\s\S]{10,2000}$/, patternMessage: "Write between 10 and 2000 characters" },
                ]}
                onSubmit={async (body) => { await publicApi.contact(body); setSent(true); }} />
            </>
          )}
        </Reveal>
      </Container>
    </>
  );
};

