import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { ArrowLeftRight, ArrowUpRight, BadgeIndianRupee, Check, CircleHelp, CreditCard, FileText, Headset, LifeBuoy, Plus, Receipt, ShieldCheck, TrendingDown, TrendingUp, Users } from "lucide-react";
import { Bento, ClosingCta, Container, CtaLink, PageIntro, Pill, Reveal, Scribble, SectionHead } from "./SiteLayout.jsx";
import { FAQS } from "./faqData.js";
import { CycleToggle, PlanCards, PlanComparison } from "../../components/plans/Pricing.jsx";
import { AppForm } from "../../components/forms/FormFields.jsx";
import { SearchInput } from "../../components/forms/Field.jsx";
import { Button, EmptyState, Spinner } from "../../components/common/ui.jsx";
import { publicApi } from "../../features/subscriptions/subscriptionSlice.js";
import { useLoader } from "../../hooks/useApp.js";
import { useCountUp, useReveal, useScrollProgress } from "../../hooks/useMotion.js";
import { emailField } from "../auth/AuthShell.jsx";

const inr = (n) => n.toLocaleString("en-IN");

// Mounts its children once scrolled into view, so their entrance animations play then
const InView = ({ children, className = "" }) => {
  const [ref, visible] = useReveal();
  return <div ref={ref} className={className}>{visible && children}</div>;
};

const ArrowLink = ({ to, children, className = "" }) => (
  <Link to={to} className={`group inline-flex items-center gap-1.5 text-[15px] font-medium text-stone-900 ${className}`}>
    <span className="wipe pb-0.5">{children}</span>
    <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:rotate-45" />
  </Link>
);

const FaqList = ({ items }) => (
  <div className="space-y-3">
    {items.map(([question, answer]) => (
      <details key={question} className="group rounded-2xl border border-stone-200 bg-surface transition-all duration-300 open:border-stone-300 open:shadow-lift">
        <summary className="flex cursor-pointer list-none items-center gap-5 px-6 py-5 text-[16px] font-medium text-stone-900 [&::-webkit-details-marker]:hidden">
          <span className="flex-1">{question}</span>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-stone-100 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-open:rotate-[135deg] group-open:bg-stone-900 group-open:text-canvas">
            <Plus className="size-4" />
          </span>
        </summary>
        <p className="max-w-2xl animate-rise px-6 pb-6 text-[15px] leading-relaxed text-stone-600">{answer}</p>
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
      <div className="mb-10 flex justify-center"><CycleToggle value={cycle} onChange={setCycle} plans={data.plans} /></div>
      <Reveal stagger>
        <PlanCards plans={data.plans} cycle={cycle} features={data.features} highlight="pro" action={(plan) => (
          <CtaLink className="w-full" secondary={plan.code !== "pro"} to={user ? `/subscription?plan=${plan.code}&cycle=${cycle}` : "/register"}>
            {plan.price === 0 ? "Start for free" : `Choose ${plan.name}`}
          </CtaLink>
        )} />
      </Reveal>
      {compare && (
        <div className="mt-24">
          <SectionHead eyebrow="Compare" title={<>Every feature, <em>side by side.</em></>} center />
          <PlanComparison plans={data.plans} features={data.features} />
        </div>
      )}
    </>
  );
};

/* ================= Hero ================= */

const BARS = [[62, 48], [70, 52], [58, 61], [80, 55], [74, 49], [88, 57]];
const ROWS = [["Salary — Kapoor & Sons", "Income", 90000], ["House rent", "Expense", -25000], ["Car loan EMI · 14/60", "Loan", -9610], ["Invoice #108 paid", "Business", 32000]];

const AppPreview = () => {
  const [ref, progress] = useScrollProgress();
  const t = Math.min(1, progress * 2.4);
  const worth = useCountUp(1284500, 2400);
  return (
    <div ref={ref} className="relative mx-auto mt-16 w-full max-w-[1240px] [perspective:1600px] sm:mt-20">
      <div className="animate-sheet [animation-delay:500ms]">
        <div className="origin-top transition-transform duration-200 ease-out will-change-transform" style={{ transform: `rotateX(${(1 - t) * 16}deg) scale(${0.94 + t * 0.06})` }}>
          <div className="rounded-[28px] border border-stone-300 bg-surface p-2 text-left shadow-pop" aria-hidden="true">
            <div className="flex items-center gap-1.5 px-3 pb-2 pt-1">
              <span className="size-2.5 rounded-full bg-stone-300" /><span className="size-2.5 rounded-full bg-stone-300" /><span className="size-2.5 rounded-full bg-stone-300" />
              <span className="mx-auto hidden rounded-full bg-stone-100 px-10 py-1 font-mono text-[10px] text-stone-500 sm:block">app.hisabflow.in/dashboard</span>
            </div>
            <div className="grid overflow-hidden rounded-[22px] border border-stone-200 bg-canvas md:grid-cols-[200px_1fr]">
              <div className="hidden border-r border-stone-200 p-4 md:block">
                <p className="mb-4 font-display text-[18px] font-bold">Hisab<em className="not-italic text-brand-600">flow</em></p>
                {["Overview", "Transactions", "Accounts", "Bills", "Loans & EMI", "Budgets", "Reports"].map((n, i) => (
                  <p key={n} className={`mb-1 rounded-lg px-3 py-2 text-[12px] ${i === 0 ? "bg-stone-900 text-canvas" : "text-stone-500"}`}>{n}</p>
                ))}
              </div>
              <div className="grid gap-3 p-3 sm:p-4">
                <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_1fr]">
                  <div className="rounded-2xl bg-night p-4 text-paper">
                    <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-paper/50">Net worth</p>
                    <p className="mt-2 text-[26px] font-medium tracking-tight tabular-nums sm:text-[30px]">₹{inr(worth)}</p>
                    <p className="mt-1 font-mono text-[10px] text-brand-300">+8.4% this quarter</p>
                  </div>
                  {[["Income", "₹1,22,000", "+12%", "text-brand-600"], ["Expenses", "₹58,340", "−4%", "text-coral"]].map(([k, v, d, c]) => (
                    <div key={k} className="hidden rounded-2xl border border-stone-200 bg-surface p-4 sm:block">
                      <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-stone-500">{k}</p>
                      <p className="mt-2 text-[20px] font-medium tabular-nums">{v}</p>
                      <p className={`mt-1 font-mono text-[10px] ${c}`}>{d} vs last month</p>
                    </div>
                  ))}
                </div>
                <div className="grid gap-3 lg:grid-cols-[1.5fr_1fr]">
                  <div className="rounded-2xl border border-stone-200 bg-surface p-4">
                    <div className="flex items-baseline justify-between"><p className="text-[12px] font-medium">Income and expenses</p><p className="font-mono text-[10px] text-stone-500">Last 6 months</p></div>
                    <div className="mt-4 flex h-32 items-end gap-3 sm:h-40">
                      {BARS.map(([a, b], i) => (
                        <div key={i} className="flex h-full flex-1 items-end gap-1">
                          <span className="flex-1 origin-bottom animate-grow-y rounded-t-md bg-brand-500" style={{ height: `${a}%`, animationDelay: `${900 + i * 80}ms` }} />
                          <span className="flex-1 origin-bottom animate-grow-y rounded-t-md bg-coral/70" style={{ height: `${b}%`, animationDelay: `${950 + i * 80}ms` }} />
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="hidden rounded-2xl border border-stone-200 bg-surface p-4 lg:block">
                    <p className="text-[12px] font-medium">Recent</p>
                    <ul className="mt-2 divide-y divide-stone-100">
                      {ROWS.map(([n, k, a], i) => (
                        <li key={n} className="ink-row flex items-center justify-between py-2.5 text-[12px]" style={{ animationDelay: `${1200 + i * 150}ms` }}>
                          <span className="min-w-0 truncate"><span className="text-stone-800">{n}</span><span className="ml-1.5 font-mono text-[9px] uppercase text-stone-400">{k}</span></span>
                          <span className={`tabular-nums ${a > 0 ? "text-brand-600" : "text-stone-700"}`}>{a > 0 ? "+" : "−"}{inr(Math.abs(a))}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="float-slow absolute -left-4 top-1/3 z-10 hidden w-48 rotate-[-6deg] rounded-2xl bg-mustard p-4 text-left text-night shadow-pop lg:block xl:-left-16">
        <p className="font-mono text-[10px] uppercase tracking-wider opacity-70">Reminder</p>
        <p className="mt-1 text-[14px] font-medium leading-snug">Card bill due in 3 days — ₹18,240</p>
      </div>
      <div className="float-slow absolute -right-4 bottom-16 z-10 hidden w-52 rotate-[5deg] rounded-2xl border border-stone-200 bg-surface p-4 text-left shadow-pop [animation-delay:-3s] lg:block xl:-right-14">
        <div className="flex items-baseline justify-between text-[12px]"><span className="font-medium">Groceries budget</span><span className="font-mono text-stone-500">72%</span></div>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-stone-100"><div className="h-full w-[72%] origin-left animate-grow-x rounded-full bg-brand-500 [animation-delay:2.1s]" /></div>
        <p className="mt-2 font-mono text-[10px] text-stone-500">₹6,400 of ₹9,000</p>
      </div>
    </div>
  );
};

const Hero = () => {
  const user = useSelector((state) => state.auth.user);
  return (
    <section className="grain relative overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-70 [background-image:linear-gradient(var(--color-stone-200)_1px,transparent_1px),linear-gradient(90deg,var(--color-stone-200)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:radial-gradient(ellipse_at_top,black_15%,transparent_65%)]" />
      <Container className="relative pb-20 pt-36 text-center sm:pt-44">
        <span className="inline-block animate-fade"><Pill>Bookkeeping for homes &amp; small businesses</Pill></span>
        <h1 className="display mx-auto mt-7 max-w-5xl text-[56px] text-stone-900 sm:text-[96px] xl:text-[120px]">
          <span className="split-line"><span>Every rupee,</span></span>{" "}
          <span className="split-line" style={{ paddingBottom: "0.25em", marginBottom: "-0.25em" }}><span style={{ animationDelay: "120ms" }}><Scribble><em>accounted</em></Scribble> for.</span></span>
        </h1>
        <p className="mx-auto mt-7 max-w-[560px] animate-rise text-[18px] leading-relaxed text-stone-600 [animation-delay:400ms]">Accounts, bills, loans, budgets and invoices in one honest ledger — so you always know what came in, what went out and what's due next.</p>
        <div className="mt-10 flex animate-rise flex-wrap items-center justify-center gap-3 [animation-delay:550ms]">
          <CtaLink to={user ? "/dashboard" : "/register"}>{user ? "Open dashboard" : "Start for free"}</CtaLink>
          <CtaLink to="/pricing" secondary>See pricing</CtaLink>
        </div>
        <p className="mt-5 animate-fade font-mono text-[11px] uppercase tracking-[0.12em] text-stone-500 [animation-delay:700ms]">Free plan · No card needed</p>
        <AppPreview />
      </Container>
    </section>
  );
};

const TICKER = ["Salary credited +₹90,000", "EMI 14 of 60 paid", "Rent −₹25,000", "Invoice #108 settled", "Budget alert · Dining 92%", "SIP −₹5,000", "Card due in 3 days", "Transfer to wallet ₹2,000", "Goal · Goa trip 64%", "Electricity bill paid"];

const Ticker = () => (
  <div className="overflow-hidden bg-night py-4 text-paper" aria-hidden="true">
    <div className="marquee">
      {[...TICKER, ...TICKER].map((t, i) => (
        <span key={i} className="flex items-center gap-6 px-6 font-mono text-[12px] uppercase tracking-[0.12em]">
          {t}<span className="size-1.5 rounded-full bg-coral" />
        </span>
      ))}
    </div>
  </div>
);

/* ================= Stats ================= */

const Stat = ({ value, suffix = "", prefix = "", label }) => {
  const n = useCountUp(value, 1600);
  return (
    <div className="px-6 py-8 text-center sm:py-10">
      <p className="display text-[48px] text-stone-900 sm:text-[64px]">{prefix}{n}{suffix}</p>
      <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.12em] text-stone-500">{label}</p>
    </div>
  );
};

const StatsBand = () => (
  <section>
    <Container className="py-16 sm:py-20">
      <InView className="grid min-h-[160px] grid-cols-2 overflow-hidden rounded-3xl border border-stone-200 bg-surface lg:grid-cols-4 [&>*]:border-stone-200 [&>*:nth-child(odd)]:border-r [&>*:nth-child(-n+2)]:border-b lg:[&>*]:border-b-0! lg:[&>*:not(:last-child)]:border-r">
        <Stat value={12} suffix="+" label="Tools in one ledger" />
        <Stat value={0} prefix="₹" label="To get started" />
        <Stat value={2} suffix=" min" label="To set up" />
        <Stat value={100} suffix="%" label="Your data, exportable" />
      </InView>
    </Container>
  </section>
);

/* ================= Bento features ================= */

const CardHead = ({ tag, title, text, light }) => (
  <div className="p-7 pb-0 sm:p-8 sm:pb-0">
    <p className={`font-mono text-[11px] uppercase tracking-[0.12em] ${light ? "opacity-60" : "text-stone-500"}`}>{tag}</p>
    <h3 className="display mt-3 text-[30px] leading-[1.05] sm:text-[36px]">{title}</h3>
    {text && <p className={`mt-3 max-w-md text-[15px] leading-relaxed ${light ? "opacity-75" : "text-stone-600"}`}>{text}</p>}
  </div>
);

const AccountCards = () => (
  <div className="relative h-56 w-full">
    {[["HDFC Savings", "Bank", "₹4,64,760", "bg-night text-paper", "-translate-x-[110px] sm:-translate-x-[170px] -rotate-[8deg] translate-y-8"], ["Cash in hand", "Cash", "₹8,450", "bg-mustard text-night", ""], ["ICICI Amazon Pay", "Credit card", "−₹18,240", "bg-coral text-white", "translate-x-[110px] sm:translate-x-[170px] rotate-[8deg] translate-y-8"]].map(([name, kind, amount, tone, pose], i) => (
      <div key={name} className={`absolute left-1/2 top-4 -ml-28 h-36 w-56 animate-deal rounded-2xl p-5 shadow-pop sm:-ml-32 sm:w-64 ${tone} ${pose}`} style={{ animationDelay: `${i * 140}ms` }}>
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] opacity-70">{kind}</p>
        <p className="mt-1 text-[14px] font-medium">{name}</p>
        <p className="display absolute bottom-4 left-5 text-[30px]">{amount}</p>
      </div>
    ))}
  </div>
);

const MiniCalendar = () => {
  const dues = { 3: 1, 5: 1, 9: 1, 18: 2, 22: 1, 28: 1 };
  return (
    <div className="grid grid-cols-7 gap-1.5 font-mono text-[11px]">
      {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
        <span key={d} className={`flex aspect-square animate-pop items-center justify-center rounded-lg ${dues[d] === 2 ? "bg-coral text-white" : dues[d] ? "bg-stone-900 text-canvas" : "bg-surface text-stone-500"}`} style={{ animationDelay: `${d * 20}ms` }}>{d}</span>
      ))}
    </div>
  );
};

const EmiBars = () => (
  <div className="flex h-36 items-end gap-1.5">
    {Array.from({ length: 12 }, (_, i) => (
      <div key={i} className="flex h-full flex-1 origin-bottom animate-grow-y flex-col justify-end gap-0.5" style={{ animationDelay: `${i * 50}ms` }}>
        <div className="rounded-t-sm bg-coral" style={{ height: `${42 - i * 2.6}%` }} />
        <div className="rounded-b-sm bg-paper" style={{ height: `${58 + i * 2.6}%` }} />
      </div>
    ))}
  </div>
);

const ForecastLine = () => (
  <svg viewBox="0 0 300 120" className="w-full overflow-visible">
    {[30, 60, 90].map((y) => <line key={y} x1="0" x2="300" y1={y} y2={y} stroke="var(--color-stone-200)" strokeDasharray="3 4" />)}
    <path d="M0 80 C 30 60, 50 85, 80 65 S 130 30, 160 48 S 220 20, 250 26 S 285 10, 300 14" fill="none" stroke="var(--color-stone-900)" strokeWidth="2.5" strokeLinecap="round" pathLength="1" className="[stroke-dasharray:1] [stroke-dashoffset:1] [animation:draw_1.8s_0.2s_var(--ease-out-quart)_forwards]" />
    <path d="M160 48 S 220 20, 250 26 S 285 10, 300 14 L300 120 L160 120 Z" fill="var(--color-brand-500)" opacity="0.12" className="animate-fade [animation-delay:1.2s]" />
    <circle cx="300" cy="14" r="5" fill="var(--color-coral)" className="animate-pop [animation-delay:1.8s]" />
  </svg>
);

const BudgetBars = () => (
  <div className="space-y-4">
    {[["Groceries", 72], ["Dining out", 92], ["Transport", 41], ["Shopping", 58]].map(([n, p], i) => (
      <div key={n}>
        <div className="flex justify-between text-[13px] font-medium"><span>{n}</span><span className="font-mono text-[11px] opacity-70">{p}%</span></div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-night/15">
          <div className={`h-full origin-left animate-grow-x rounded-full ${p > 90 ? "bg-coral" : "bg-night"}`} style={{ width: `${p}%`, animationDelay: `${i * 120}ms` }} />
        </div>
      </div>
    ))}
  </div>
);

const InvoiceCard = () => (
  <div className="mx-auto w-full max-w-sm animate-sheet rounded-2xl border border-stone-200 bg-canvas p-5 shadow-lift">
    <div className="flex items-start justify-between">
      <div><p className="font-mono text-[10px] uppercase tracking-wider text-stone-500">Invoice #108</p><p className="mt-1 text-[14px] font-medium">Sharma Interiors</p></div>
      <span className="stamp rounded-full border border-brand-500 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-brand-600 [animation-delay:0.6s]">Paid</span>
    </div>
    <div className="mt-4 space-y-1.5 border-t border-dashed border-stone-300 pt-4 text-[12px]">
      {[["Design consultation", "18,000"], ["Site visits × 4", "8,000"], ["GST 18%", "4,680"]].map(([k, v]) => <p key={k} className="flex justify-between"><span className="text-stone-600">{k}</span><span className="tabular-nums">{v}</span></p>)}
    </div>
    <p className="mt-4 flex items-baseline justify-between border-t border-stone-200 pt-3"><span className="text-[12px] text-stone-500">Total</span><span className="text-[20px] font-medium tabular-nums">₹30,680</span></p>
  </div>
);

const TeamRoles = () => (
  <div className="space-y-2.5">
    {[["Riya Mehta", "Owner", "RM"], ["Arjun (CA)", "Accountant", "AR"], ["Neha", "Staff", "NE"]].map(([n, r, i], k) => (
      <div key={n} className="flex animate-slide items-center gap-3 rounded-2xl bg-white/10 px-4 py-3" style={{ animationDelay: `${k * 120}ms` }}>
        <span className="flex size-9 items-center justify-center rounded-full bg-white/90 text-[11px] font-semibold text-brand-700">{i}</span>
        <span className="flex-1 text-[14px]">{n}</span>
        <span className="rounded-full border border-white/30 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider">{r}</span>
      </div>
    ))}
  </div>
);

const FeatureBento = () => (
  <section>
    <Container className="py-20 sm:py-28">
      <SectionHead eyebrow="Everything inside" title={<>One ledger. <em>Every</em> kind of money.</>} center>Start with the basics and add planning and business tools as you grow.</SectionHead>
      <div className="grid gap-4 lg:grid-cols-6 lg:gap-5">
        <Bento className="flex flex-col lg:col-span-4">
          <CardHead tag="Money" title="Every account on one balance sheet." text="Bank, cash, wallets and credit cards side by side. Transfers between your own accounts never count as spending." />
          <InView className="mt-auto min-h-64 overflow-hidden px-6 pt-6"><AccountCards /></InView>
        </Bento>
        <Bento tone="muted" className="flex flex-col lg:col-span-2">
          <CardHead tag="Bills" title="Due dates, on a calendar." />
          <InView className="mt-auto min-h-64 p-7 sm:p-8"><MiniCalendar /><p className="mt-4 text-[12px] text-stone-600"><span className="mr-1.5 inline-block size-2 rounded-full bg-coral" />Card due on the 18th — reminder set</p></InView>
        </Bento>
        <Bento tone="night" className="flex flex-col lg:col-span-2">
          <CardHead tag="Loans & EMI" title="See where each EMI goes." light />
          <InView className="mt-auto min-h-52 p-7 sm:p-8"><EmiBars /><div className="mt-4 flex gap-4 font-mono text-[10px] opacity-70"><span>■ Principal</span><span className="text-coral">■ Interest</span></div></InView>
        </Bento>
        <Bento className="flex flex-col lg:col-span-2">
          <CardHead tag="Forecast" title="Next month, before it starts." />
          <InView className="mt-auto min-h-52 p-7 sm:p-8"><ForecastLine /><p className="mt-3 flex justify-between text-[13px]"><span className="text-stone-500">Expected 31 Mar</span><span className="font-medium tabular-nums">₹5,82,300</span></p></InView>
        </Bento>
        <Bento tone="mustard" className="flex flex-col lg:col-span-2">
          <CardHead tag="Budgets" title="Spend with a plan." light />
          <InView className="mt-auto min-h-52 p-7 sm:p-8"><BudgetBars /></InView>
        </Bento>
        <Bento className="flex flex-col lg:col-span-3">
          <CardHead tag="Invoices" title="Get paid, and know who still owes you." />
          <InView className="mt-auto min-h-64 p-7 sm:p-8"><InvoiceCard /></InView>
        </Bento>
        <Bento tone="green" className="flex flex-col lg:col-span-3">
          <CardHead tag="Team" title="Share with exactly the right people." text="Invite family, staff or your accountant with only the access they need." light />
          <InView className="mt-auto min-h-56 p-7 sm:p-8"><TeamRoles /></InView>
        </Bento>
      </div>
    </Container>
  </section>
);

/* ================= Steps ================= */

const StepAccount = () => (
  <div className="space-y-2.5">
    <div className="animate-rise rounded-xl border border-stone-200 bg-surface px-4 py-3 text-[13px]"><p className="font-mono text-[10px] uppercase text-stone-500">Account</p>HDFC Savings</div>
    <div className="animate-rise rounded-xl border border-stone-900 bg-surface px-4 py-3 text-[13px] shadow-[0_0_0_4px_var(--color-stone-200)] [animation-delay:120ms]"><p className="font-mono text-[10px] uppercase text-stone-500">Opening balance</p><span className="tabular-nums">₹1,20,000</span><span className="ml-0.5 inline-block h-4 w-px translate-y-0.5 animate-pulse bg-stone-900" /></div>
  </div>
);

const StepRecord = () => (
  <div className="grid grid-cols-2 gap-2.5">
    {[[TrendingUp, "Income", "bg-brand-50 text-brand-700"], [TrendingDown, "Expense", "bg-red-50 text-red-700"], [ArrowLeftRight, "Transfer", "bg-sky-50 text-sky-700"], [Receipt, "Bill", "bg-amber-50 text-amber-700"]].map(([Icon, l, c], i) => (
      <div key={l} className={`flex animate-pop items-center gap-2 rounded-xl px-3 py-3 text-[13px] font-medium ${c}`} style={{ animationDelay: `${i * 100}ms` }}><Icon className="size-4" />{l}</div>
    ))}
  </div>
);

const StepReview = () => {
  const p = useCountUp(68, 1400);
  const c = 2 * Math.PI * 38;
  return (
    <div className="flex items-center gap-5">
      <svg width="96" height="96" className="shrink-0 -rotate-90"><circle cx="48" cy="48" r="38" fill="none" stroke="var(--color-stone-200)" strokeWidth="10" /><circle cx="48" cy="48" r="38" fill="none" stroke="var(--color-brand-500)" strokeWidth="10" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (p / 100) * c} /></svg>
      <div><p className="display text-[40px] leading-none">{p}%</p><p className="mt-1 text-[13px] text-stone-500">of the month's budget used</p></div>
    </div>
  );
};

const STEPS = [
  ["Add your accounts", "Enter each bank, cash or card account with its opening balance.", StepAccount],
  ["Record what happens", "Log income and expenses, add bills and loans, or import a CSV.", StepRecord],
  ["Review and decide", "The dashboard and reports show how the month is really going.", StepReview],
];

const Steps = () => (
  <section className="border-y border-stone-200 bg-surface">
    <Container className="py-20 sm:py-28">
      <SectionHead eyebrow="How it works" title={<>Set up over <em>one cup</em> of chai.</>} action={<CtaLink to="/register">Create free account</CtaLink>} />
      <Reveal stagger className="grid gap-5 md:grid-cols-3">
        {STEPS.map(([title, text, Visual], i) => (
          <Bento key={title} tone="muted" className="flex flex-col p-7 sm:p-8">
            <div className="flex items-center justify-between">
              <span className="display flex size-14 items-center justify-center rounded-full bg-stone-900 text-[28px] text-canvas">{i + 1}</span>
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-stone-400">Step {i + 1} of 3</span>
            </div>
            <h3 className="mt-6 text-[20px] font-medium tracking-tight text-stone-900">{title}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-stone-600">{text}</p>
            <InView className="mt-auto min-h-28 pt-8"><Visual /></InView>
          </Bento>
        ))}
      </Reveal>
    </Container>
  </section>
);

/* ================= Audiences ================= */

const AUDIENCES = [
  ["Households", "Track spending, manage loans and save toward shared goals.", ["Shared family workspace", "EMI and bill reminders", "Savings goals with progress", "Monthly budgets by category"], "bg-mustard text-night", "₹22,140", "saved this month"],
  ["Freelancers", "Separate work income from personal spending and plan for uneven months.", ["Separate work and personal workspaces", "Invoices with payment tracking", "Cash-flow forecast", "CSV import from your bank"], "bg-brand-600 text-white", "₹1.8L", "invoiced this quarter"],
  ["Small businesses", "Invoice customers, pay suppliers on time and work with your team.", ["Customers and vendors", "Team roles and permissions", "Audit log of every change", "PDF and Excel reports"], "bg-night text-paper", "14", "invoices settled"],
];

const Audiences = () => {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return undefined;
    const id = setTimeout(() => setActive((a) => (a + 1) % AUDIENCES.length), 6000);
    return () => clearTimeout(id);
  }, [active, paused]);
  const [name, text, items, tone, figure, figureLabel] = AUDIENCES[active];

  return (
    <section>
      <Container className="py-20 sm:py-28">
        <SectionHead eyebrow="Who it's for" title={<>Built for how <em>you</em> keep money.</>} />
        <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]" onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)}>
          <div className="flex flex-col gap-3" role="tablist">
            {AUDIENCES.map(([n, t], i) => (
              <button key={n} type="button" role="tab" aria-selected={active === i} onClick={() => setActive(i)}
                className={`relative overflow-hidden rounded-3xl border p-6 text-left transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${active === i ? "border-stone-900 bg-surface shadow-lift" : "border-stone-200 hover:border-stone-300 hover:bg-surface/60"}`}>
                <div className="flex items-baseline justify-between gap-4">
                  <span className={`display text-[30px] transition-colors sm:text-[36px] ${active === i ? "text-stone-900" : "text-stone-400"}`}>{n}</span>
                  <span className="font-mono text-[11px] text-stone-400">0{i + 1}</span>
                </div>
                <span className={`grid text-[14px] text-stone-600 transition-all duration-500 ${active === i ? "mt-2 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}><span className="overflow-hidden">{t}</span></span>
                {active === i && !paused && <span key={active} className="absolute bottom-0 left-0 h-0.5 w-full origin-left animate-[grow-x_6s_linear_both] bg-coral" />}
              </button>
            ))}
          </div>
          <div key={active} className={`grain flex min-h-[440px] animate-sheet flex-col justify-between overflow-hidden rounded-3xl p-8 sm:p-10 ${tone}`}>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] opacity-60">For {name.toLowerCase()}</p>
              <p className="display mt-4 max-w-lg text-[34px] leading-[1.08] sm:text-[44px]">{text}</p>
            </div>
            <div className="mt-10 grid gap-8 sm:grid-cols-[1.4fr_1fr] sm:items-end">
              <ul className="stagger space-y-3">
                {items.map((item) => <li key={item} className="flex items-center gap-3 text-[15px]"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-current/15"><Check className="size-3.5" /></span>{item}</li>)}
              </ul>
              <div className="rounded-2xl bg-current/10 p-5">
                <p className="display text-[48px] leading-none">{figure}</p>
                <p className="mt-2 font-mono text-[10px] uppercase tracking-wider opacity-70">{figureLabel}</p>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
};

/* ================= FAQ teaser ================= */

const FaqTeaser = () => (
  <section className="border-t border-stone-200">
    <Container className="grid gap-10 py-20 sm:py-28 lg:grid-cols-[1fr_1.5fr] lg:gap-16">
      <div className="flex flex-col gap-6">
        <SectionHead eyebrow="FAQ" title={<>Asked <em>often.</em></>} className="mb-0!" />
        <Bento tone="night" className="mt-auto p-7">
          <CircleHelp className="size-6 text-mustard" />
          <p className="display mt-4 text-[28px]">Still wondering about something?</p>
          <p className="mt-2 text-[14px] opacity-70">A person reads every message and replies by email.</p>
          <Link to="/contact" className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-paper px-5 text-[14px] font-medium text-night transition-colors hover:bg-mustard">Write to us <ArrowUpRight className="size-4" /></Link>
        </Bento>
      </div>
      <div>
        <FaqList items={[FAQS[0].items[0], FAQS[1].items[0], FAQS[1].items[1], FAQS[2].items[0], FAQS[3].items[0]]} />
        <ArrowLink to="/faq" className="mt-8">Read all questions</ArrowLink>
      </div>
    </Container>
  </section>
);

/* ================= Home ================= */

export const HomePage = () => (
  <>
    <Hero />
    <Ticker />
    <StatsBand />
    <FeatureBento />
    <Steps />
    <Audiences />
    <section className="border-t border-stone-200 bg-surface">
      <Container className="py-20 sm:py-28">
        <SectionHead eyebrow="Pricing" title={<>Plans that grow <em>with you.</em></>} center>Pay monthly, or choose yearly and save.</SectionHead>
        <PricingSection />
        <div className="mt-10 text-center"><ArrowLink to="/pricing">Compare every feature</ArrowLink></div>
      </Container>
    </section>
    <FaqTeaser />
    <ClosingCta />
  </>
);

/* ================= Pricing ================= */

export const PricingPage = () => (
  <>
    <PageIntro eyebrow="Pricing" title="Simple plans, honest prices.">Every plan includes core bookkeeping. Higher plans add capacity and more tools.</PageIntro>
    <Container className="pb-20"><PricingSection compare /></Container>
    <section className="border-t border-stone-200">
      <Container className="grid gap-10 py-20 sm:py-28 lg:grid-cols-[1fr_1.5fr] lg:gap-16">
        <SectionHead eyebrow="Billing" title={<>Billing <em>questions.</em></>} className="mb-0! lg:sticky lg:top-28 lg:self-start" />
        <FaqList items={FAQS[1].items} />
      </Container>
    </section>
    <ClosingCta />
  </>
);

/* ================= About ================= */

const PRINCIPLES = [
  [ShieldCheck, "Records you can trust", "Entries are never silently changed. Corrections are recorded as reversals, so every balance can be traced back.", "surface", "lg:col-span-3"],
  [FileText, "Plain language", "Each screen says what it does and what it affects. No accounting degree needed.", "mustard", "lg:col-span-3"],
  [BadgeIndianRupee, "Built for rupees", "Amounts, formatting and everyday categories follow how money is handled in India.", "green", "lg:col-span-2"],
  [Users, "Shared when you want", "Invite family, staff or your accountant with only the access they need.", "night", "lg:col-span-4"],
];

export const AboutPage = () => (
  <>
    <PageIntro eyebrow="About" title="Bookkeeping people actually keep up with.">Hisab means account, or reckoning. HisabFlow makes keeping that account simple enough to do every week.</PageIntro>

    <Container className="pb-20 sm:pb-28">
      <Reveal stagger className="grid gap-4 lg:grid-cols-3 lg:gap-5">
        <Bento className="p-8 sm:p-10 lg:col-span-2 lg:row-span-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-stone-500">Why we built it</p>
          <p className="display mt-4 text-[36px] leading-[1.05] text-stone-900 sm:text-[52px]">A notebook, a spreadsheet and an alarm <em>aren't a system.</em></p>
          <div className="mt-8 grid gap-6 text-[16px] leading-relaxed text-stone-600 md:grid-cols-2">
            <p>Most people track money in pieces: a banking app, a notebook for loans, a spreadsheet for bills and a phone reminder for EMIs. Each piece is correct on its own, but none shows the whole picture.</p>
            <p>HisabFlow puts those pieces into one ledger. A bill payment updates the bill and the account together. An EMI splits into principal and interest. The same system works for a household and for a business.</p>
          </div>
        </Bento>
        <Bento tone="night" className="flex min-h-60 flex-col justify-between p-8">
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] opacity-60">One ledger for</p>
          <p className="display mt-6 text-[40px] leading-[1]">Accounts, bills, loans, budgets &amp; invoices</p>
        </Bento>
        <Bento tone="coral" className="flex min-h-60 flex-col justify-between p-8">
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] opacity-70">Workspaces</p>
          <div><p className="display text-[64px] leading-none">Home + Work</p><p className="mt-3 text-[15px] opacity-85">Keep them apart, switch in one click.</p></div>
        </Bento>
      </Reveal>
    </Container>

    <section className="border-y border-stone-200 bg-surface">
      <Container className="py-20 sm:py-28">
        <SectionHead eyebrow="Principles" title={<>What we <em>care</em> about.</>} center />
        <Reveal stagger className="grid gap-4 lg:grid-cols-6 lg:gap-5">
          {PRINCIPLES.map(([Icon, title, text, tone, span], i) => (
            <Bento key={title} tone={tone === "surface" ? "muted" : tone} className={`flex min-h-64 flex-col justify-between p-8 ${span}`}>
              <div className="flex items-center justify-between">
                <span className="flex size-11 items-center justify-center rounded-full bg-current/10"><Icon className="size-5" /></span>
                <span className="font-mono text-[11px] opacity-50">0{i + 1}</span>
              </div>
              <div>
                <h3 className="display mt-8 text-[32px]">{title}</h3>
                <p className="mt-2 max-w-md text-[15px] leading-relaxed opacity-75">{text}</p>
              </div>
            </Bento>
          ))}
        </Reveal>
      </Container>
    </section>

    <Container className="py-20 sm:py-28">
      <SectionHead eyebrow="Who it's for" title={<>Three kinds of <em>keepers.</em></>} />
      <Reveal stagger className="grid gap-4 md:grid-cols-3 lg:gap-5">
        {AUDIENCES.map(([t, d, items, tone]) => (
          <div key={t} className={`grain flex min-h-80 flex-col justify-between rounded-3xl p-8 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-2 ${tone}`}>
            <h3 className="display text-[40px]">{t}</h3>
            <div>
              <p className="text-[15px] leading-relaxed opacity-85">{d}</p>
              <p className="mt-5 border-t border-current/20 pt-4 font-mono text-[11px] uppercase tracking-wider opacity-70">{items[0]}</p>
            </div>
          </div>
        ))}
      </Reveal>
    </Container>
    <ClosingCta />
  </>
);

/* ================= FAQ ================= */

export const FaqPage = () => {
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const groups = FAQS.map((g) => ({ ...g, items: g.items.filter(([q, a]) => !term || `${q} ${a}`.toLowerCase().includes(term)) })).filter((g) => g.items.length);
  const slug = (s) => s.toLowerCase().replace(/[^a-z]+/g, "-");
  return (
    <>
      <PageIntro eyebrow="FAQ" title="Questions, answered plainly." aside={
        <SearchInput className="w-[min(480px,85vw)] [&_input]:h-12 [&_input]:rounded-full [&_input]:text-[15px]" placeholder="Search questions" aria-label="Search questions" value={query} onChange={(e) => setQuery(e.target.value)} />
      }>About getting started, plans, features and how your data is handled.</PageIntro>
      <Container className="grid gap-10 pb-20 sm:pb-28 lg:grid-cols-[280px_1fr] lg:gap-16">
        <aside className="min-w-0 lg:sticky lg:top-28 lg:self-start">
          <nav className="flex gap-2 overflow-x-auto pb-1 lg:flex-col" aria-label="Topics">
            {groups.map((g) => (
              <a key={g.group} href={`#${slug(g.group)}`} className="flex shrink-0 items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-surface px-5 py-3.5 text-[14px] font-medium text-stone-700 transition-all duration-300 hover:border-stone-900 hover:text-stone-900">
                {g.group}<span className="font-mono text-[11px] text-stone-400">{g.items.length}</span>
              </a>
            ))}
          </nav>
          <Bento tone="night" className="mt-4 hidden p-6 lg:block">
            <LifeBuoy className="size-5 text-mustard" />
            <p className="display mt-3 text-[24px]">Can't find it?</p>
            <Link to="/contact" className="mt-4 inline-flex items-center gap-1.5 text-[14px] text-paper/80 hover:text-paper">Ask us directly <ArrowUpRight className="size-4" /></Link>
          </Bento>
        </aside>
        <div className="min-w-0">
          {groups.length === 0 && <EmptyState title="No matching questions"><Link to="/contact" className="link">Ask us directly</Link></EmptyState>}
          <div className="space-y-16">
            {groups.map((g) => (
              <Reveal key={g.group}>
                <section id={slug(g.group)} className="scroll-mt-28">
                  <h2 className="display mb-6 text-[36px] text-stone-900 sm:text-[44px]">{g.group}</h2>
                  <FaqList items={g.items} />
                </section>
              </Reveal>
            ))}
          </div>
        </div>
      </Container>
      <ClosingCta />
    </>
  );
};

/* ================= Contact ================= */

const CHANNELS = [
  [CreditCard, "Sales", "Help choosing the right plan for your household or team.", "muted"],
  [Headset, "Support", "Trouble signing in or something that doesn't look right.", "mustard"],
  [Receipt, "Billing", "Questions about your subscription or billing cycle.", "green"],
];

export const ContactPage = () => {
  const user = useSelector((state) => state.auth.user);
  const [sent, setSent] = useState(false);
  return (
    <>
      <PageIntro eyebrow="Contact" title="Write to us. A person replies.">Questions about HisabFlow, help with your account or choosing a plan.</PageIntro>
      <Container className="grid gap-5 pb-20 sm:pb-28 lg:grid-cols-[1fr_1.5fr]">
        <Reveal stagger className="grid content-start gap-4">
          {CHANNELS.map(([Icon, t, d, tone]) => (
            <Bento key={t} tone={tone} className="flex items-start gap-5 p-7">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-current/10"><Icon className="size-5" /></span>
              <div><h2 className="display text-[28px] leading-none">{t}</h2><p className="mt-2 text-[15px] opacity-75">{d}</p></div>
            </Bento>
          ))}
          <Bento tone="night" className="p-7">
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] opacity-60">Quick answers</p>
            <p className="display mt-3 text-[26px]">Most questions are already in the FAQ.</p>
            <Link to="/faq" className="mt-5 inline-flex items-center gap-1.5 text-[14px] text-paper/80 hover:text-paper">Browse the FAQ <ArrowUpRight className="size-4" /></Link>
          </Bento>
        </Reveal>
        <Reveal className="relative rounded-3xl border border-stone-200 bg-surface p-7 shadow-lift sm:p-10">
          {sent ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center" role="status">
              <div className="stamp mb-6 flex size-24 rotate-[-10deg] items-center justify-center rounded-full border-2 border-coral text-coral [animation-delay:0s]"><span className="display text-[26px]">Sent</span></div>
              <h2 className="display text-[40px] text-stone-900">Thanks — it's with us.</h2>
              <p className="mt-2 text-[15px] text-stone-600">We'll reply to the email address you gave.</p>
              <Button variant="secondary" className="mt-8" onClick={() => setSent(false)}>Send another message</Button>
            </div>
          ) : (
            <>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-stone-500">New message</p>
              <p className="display mb-8 mt-2 text-[36px] text-stone-900">Dear HisabFlow,</p>
              <AppForm key={user?.id || "guest"} block submitLabel="Send message" success="Message sent"
                defaults={{ name: user?.name || "", email: user?.email || "" }}
                fields={[
                  { name: "name", label: "Name", autoComplete: "name", pattern: /^.{2,60}$/, patternMessage: "Enter your name" },
                  { ...emailField, full: false },
                  { name: "topic", label: "Topic", type: "select", default: "general", full: true, options: [["general", "General question"], ["sales", "Sales and plans"], ["support", "Support"], ["billing", "Billing"]].map(([value, label]) => ({ value, label })) },
                  { name: "message", label: "Message", type: "textarea", rows: 7, full: true, pattern: /^[\s\S]{10,2000}$/, patternMessage: "Write between 10 and 2000 characters" },
                ]}
                onSubmit={async (body) => { await publicApi.contact(body); setSent(true); }} />
            </>
          )}
        </Reveal>
      </Container>
    </>
  );
};
