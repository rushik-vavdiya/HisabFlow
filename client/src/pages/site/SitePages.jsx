import { useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { Plus } from "lucide-react";
import { ClosingCta, Container, CtaLink, PageIntro, SectionHead } from "./SiteLayout.jsx";
import { FAQS } from "./faqData.js";
import { CycleToggle, PlanCards, PlanComparison } from "../../components/plans/Pricing.jsx";
import { AppForm } from "../../components/forms/FormFields.jsx";
import { SearchInput } from "../../components/forms/Field.jsx";
import { Button, EmptyState, Spinner } from "../../components/common/ui.jsx";
import { publicApi } from "../../features/subscriptions/subscriptionSlice.js";
import { useLoader } from "../../hooks/useApp.js";
import { emailField } from "../auth/AuthShell.jsx";

const FaqList = ({ items }) => (
  <div className="border-t border-stone-300">
    {items.map(([question, answer]) => (
      <details key={question} className="group border-b border-stone-200">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-[15px] font-medium text-stone-900 [&::-webkit-details-marker]:hidden">
          {question}
          <Plus className="size-4 shrink-0 text-stone-500 transition-transform group-open:rotate-45" />
        </summary>
        <p className="max-w-2xl pb-5 text-sm leading-relaxed text-stone-600">{answer}</p>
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
      <div className="mb-6"><CycleToggle value={cycle} onChange={setCycle} plans={data.plans} /></div>
      <PlanCards plans={data.plans} cycle={cycle} features={data.features} highlight="pro" action={(plan) => (
        <CtaLink className="w-full" secondary={plan.code !== "pro"} to={user ? `/subscription?plan=${plan.code}&cycle=${cycle}` : "/register"}>
          {plan.price === 0 ? "Start for free" : `Choose ${plan.name}`}
        </CtaLink>
      )} />
      {compare && (
        <div className="mt-16">
          <h2 className="mb-6 font-serif text-2xl font-semibold text-stone-900">Compare plans</h2>
          <PlanComparison plans={data.plans} features={data.features} />
        </div>
      )}
    </>
  );
};

const BENEFITS = [
  ["Know where your money is", "Bank, cash, wallets and credit cards sit in one place, with a balance sheet that shows what you own and what you owe."],
  ["Stop missing payments", "Bills, EMIs and card dues appear on a calendar, and reminders arrive before each due date."],
  ["Understand your loans", "See how much of every EMI goes to principal and interest, and what a prepayment changes."],
  ["Spend with a plan", "Set monthly budgets by category and get an alert before you go over."],
  ["See what's coming", "A cash-flow forecast combines scheduled payments with your usual spending."],
  ["Get paid by customers", "Send invoices, record payments and see who still owes you."],
];

const MODULES = [
  ["Money", ["Accounts and transfers", "Income and expenses", "Credit cards", "Reconciliation"]],
  ["Obligations", ["Bills", "Loans borrowed and lent", "EMI schedules", "Recurring entries"]],
  ["Planning", ["Budgets", "Savings goals", "Insights and forecast", "Reports"]],
  ["Business", ["Invoices", "Contacts", "Team roles", "Audit log"]],
];

const STEPS = [
  ["Add your accounts", "Enter each account and its opening balance."],
  ["Record what happens", "Log income and expenses, add bills and loans, or import a CSV."],
  ["Review and decide", "Use the dashboard and reports to see how the month is going."],
];

const Preview = () => (
  <div className="surface overflow-hidden" aria-hidden="true">
    <div className="flex items-center justify-between border-b border-stone-200 px-5 py-3">
      <span className="text-[13px] font-medium text-stone-900">My Workspace</span>
      <span className="font-mono text-[11px] text-stone-500">Sample data</span>
    </div>
    <div className="grid grid-cols-3 divide-x divide-stone-200 border-b border-stone-200">
      {[["Income", "₹1,10,000", "text-emerald-700"], ["Expenses", "₹46,700", "text-red-700"], ["Saved", "₹63,300", "text-stone-900"]].map(([k, v, c]) => (
        <div key={k} className="px-4 py-4"><p className="eyebrow">{k}</p><p className={`mt-1.5 text-sm font-medium tabular-nums sm:text-lg ${c}`}>{v}</p></div>
      ))}
    </div>
    <div className="flex h-36 items-end gap-3 border-b border-stone-200 px-5 pt-5">
      {[[70, 40], [75, 45], [72, 38], [80, 50], [78, 42], [95, 48]].map(([a, b], i) => (
        <div key={i} className="flex h-full flex-1 items-end gap-0.5">
          <div className="flex-1 bg-[#3f6f54]" style={{ height: `${a}%` }} />
          <div className="flex-1 bg-[#b5523b]" style={{ height: `${b}%` }} />
        </div>
      ))}
    </div>
    <ul className="divide-y divide-stone-100 px-5 text-[13px]">
      {[["Salary", "Income", "+₹90,000"], ["Rent", "Expense", "−₹25,000"], ["Car loan EMI", "Loan", "−₹9,610"]].map(([n, t, v]) => (
        <li key={n} className="flex items-center justify-between py-2.5">
          <span className="text-stone-800">{n}<span className="ml-2 text-xs text-stone-500">{t}</span></span>
          <span className={`font-mono text-xs ${v.startsWith("+") ? "text-emerald-700" : "text-red-700"}`}>{v}</span>
        </li>
      ))}
    </ul>
  </div>
);

export const HomePage = () => {
  const user = useSelector((state) => state.auth.user);
  return (
    <>
      <section className="border-b border-stone-200">
        <Container className="grid items-center gap-12 py-16 lg:grid-cols-[1.05fr_1fr] lg:py-24">
          <div>
            <p className="eyebrow">Personal and small business finance</p>
            <h1 className="mt-4 font-serif text-5xl font-semibold leading-[1.05] tracking-tight text-stone-900 sm:text-6xl">One honest record of all your money.</h1>
            <p className="mt-6 max-w-lg text-base leading-relaxed text-stone-600">HisabFlow brings your accounts, bills, loans, budgets and invoices into a single ledger, so you always know what came in, what went out and what's due next.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <CtaLink to={user ? "/dashboard" : "/register"}>{user ? "Open dashboard" : "Start for free"}</CtaLink>
              <CtaLink to="/pricing" secondary>See pricing</CtaLink>
            </div>
            <p className="mt-4 text-xs text-stone-500">Free plan available. Monthly and yearly options when you need more.</p>
          </div>
          <Preview />
        </Container>
      </section>

      <section>
        <Container className="py-20">
          <SectionHead eyebrow="Benefits" title="Less guessing about your finances">The everyday questions about money, answered from one set of records.</SectionHead>
          <div className="ledger-strip sm:grid-cols-2 lg:grid-cols-3">
            {BENEFITS.map(([title, text], i) => (
              <div key={title} className="p-6">
                <span className="font-mono text-xs text-stone-400">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-4 font-semibold text-stone-900">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">{text}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="border-y border-stone-200 bg-surface">
        <Container className="py-20">
          <SectionHead eyebrow="What's inside" title="Everything your books need">Start with the basics and add planning and business tools as you grow.</SectionHead>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {MODULES.map(([title, items]) => (
              <div key={title} className="border-t-2 border-ink pt-4">
                <h3 className="font-serif text-xl font-semibold text-stone-900">{title}</h3>
                <ul className="mt-3 space-y-2 text-sm text-stone-600">{items.map((item) => <li key={item}>{item}</li>)}</ul>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section>
        <Container className="py-20">
          <SectionHead eyebrow="How it works" title="Up and running in three steps" />
          <ol className="grid gap-8 md:grid-cols-3">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="border-l border-stone-300 pl-5">
                <span className="font-serif text-3xl text-brand-600">{i + 1}</span>
                <h3 className="mt-2 font-semibold text-stone-900">{title}</h3>
                <p className="mt-1 text-sm text-stone-600">{text}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section className="border-t border-stone-200">
        <Container className="py-20">
          <SectionHead eyebrow="Pricing" title="Plans that grow with you">Pay monthly, or choose yearly and save.</SectionHead>
          <PricingSection />
          <p className="mt-6 text-sm"><Link to="/pricing" className="link">Compare all features</Link></p>
        </Container>
      </section>

      <section className="border-t border-stone-200">
        <Container className="grid gap-10 py-20 lg:grid-cols-[1fr_2fr]">
          <div>
            <SectionHead eyebrow="FAQ" title="Common questions" />
            <Link to="/faq" className="link text-sm">Read all questions</Link>
          </div>
          <FaqList items={[FAQS[0].items[0], FAQS[1].items[0], FAQS[1].items[1], FAQS[2].items[0], FAQS[3].items[0]]} />
        </Container>
      </section>
      <ClosingCta />
    </>
  );
};

export const PricingPage = () => (
  <>
    <PageIntro eyebrow="Pricing" title="Simple plans, monthly or yearly">Every plan includes core bookkeeping. Higher plans add more capacity and more tools.</PageIntro>
    <Container className="py-14"><PricingSection compare /></Container>
    <Container className="pb-20">
      <h2 className="mb-6 font-serif text-2xl font-semibold text-stone-900">Billing questions</h2>
      <FaqList items={FAQS[1].items} />
    </Container>
    <ClosingCta />
  </>
);

const PRINCIPLES = [
  ["Records you can trust", "Entries are never silently changed. Corrections are recorded as reversals, so you can always trace a balance back."],
  ["Plain language", "Finance software shouldn't need an accounting degree. Each screen says what it does and what it affects."],
  ["Built for rupees", "Amounts, number formatting and everyday categories are set up for how money is handled in India."],
  ["Shared when you want", "Invite family, staff or your accountant with only the access they need."],
];

export const AboutPage = () => (
  <>
    <PageIntro eyebrow="About" title="Bookkeeping that people actually keep up with">Hisab means account or reckoning. HisabFlow is our attempt to make keeping that account simple enough to do every week.</PageIntro>
    <Container className="grid gap-10 py-16 lg:grid-cols-[1fr_2fr]">
      <p className="eyebrow">Why we built it</p>
      <div className="max-w-2xl space-y-5 text-[15px] leading-relaxed text-stone-700">
        <p>Most people track money in pieces: a banking app, a notebook for loans, a spreadsheet for bills and a reminder on the phone for EMIs. Each piece is correct on its own, but none of them shows the whole picture.</p>
        <p>HisabFlow puts those pieces into one ledger. A bill payment updates the bill and the account together. An EMI payment splits into principal and interest. A transfer between your own accounts isn't counted as spending.</p>
        <p>The same system works for a household and for a small business, with separate workspaces when you need both.</p>
      </div>
    </Container>
    <section className="border-y border-stone-200 bg-surface">
      <Container className="py-16">
        <SectionHead eyebrow="Principles" title="What we care about" />
        <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
          {PRINCIPLES.map(([title, text]) => (
            <div key={title} className="border-t border-stone-300 pt-4">
              <h3 className="font-semibold text-stone-900">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">{text}</p>
            </div>
          ))}
        </div>
      </Container>
    </section>
    <Container className="py-16">
      <SectionHead eyebrow="Who it's for" title="Three kinds of users" />
      <div className="ledger-strip md:grid-cols-3">
        {[["Households", "Track spending, manage loans and save toward shared goals."], ["Freelancers", "Separate work income from personal spending and plan for uneven months."], ["Small businesses", "Invoice customers, pay suppliers on time and work with your team."]].map(([t, d]) => (
          <div key={t} className="p-6"><h3 className="font-serif text-xl font-semibold text-stone-900">{t}</h3><p className="mt-2 text-sm text-stone-600">{d}</p></div>
        ))}
      </div>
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
      <PageIntro eyebrow="FAQ" title="Frequently asked questions">Answers about getting started, plans, features and how your data is handled.</PageIntro>
      <Container className="py-14">
        <SearchInput className="mb-12 max-w-md" placeholder="Search questions" aria-label="Search questions" value={query} onChange={(e) => setQuery(e.target.value)} />
        {groups.length === 0 && <EmptyState title="No matching questions"><Link to="/contact" className="link">Ask us directly</Link></EmptyState>}
        <div className="space-y-14">
          {groups.map((g) => (
            <section key={g.group} className="grid gap-4 lg:grid-cols-[1fr_2.5fr]">
              <h2 className="font-serif text-xl font-semibold text-stone-900">{g.group}</h2>
              <FaqList items={g.items} />
            </section>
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
      <PageIntro eyebrow="Contact" title="Get in touch">Questions about HisabFlow, help with your account or choosing a plan. Send us a message.</PageIntro>
      <Container className="grid gap-12 py-14 lg:grid-cols-[1fr_1.6fr]">
        <div className="space-y-8">
          {[["Sales", "Help choosing the right plan for your household or team."], ["Support", "Trouble signing in or something that doesn't look right."], ["Billing", "Questions about your subscription or billing cycle."]].map(([t, d]) => (
            <div key={t} className="border-t border-stone-300 pt-4"><h2 className="font-semibold text-stone-900">{t}</h2><p className="mt-1 text-sm text-stone-600">{d}</p></div>
          ))}
          <p className="text-sm text-stone-600">Looking for a quick answer? Check the <Link to="/faq" className="link">FAQ</Link>.</p>
        </div>
        <div className="surface p-6 sm:p-8">
          {sent ? (
            <div className="py-10 text-center" role="status">
              <h2 className="font-serif text-2xl font-semibold text-stone-900">Thanks, we got your message.</h2>
              <p className="mt-2 text-sm text-stone-600">We'll reply to the email address you gave us.</p>
              <Button variant="secondary" className="mt-6" onClick={() => setSent(false)}>Send another message</Button>
            </div>
          ) : (
            <AppForm key={user?.id || "guest"} block submitLabel="Send message" success="Message sent"
              defaults={{ name: user?.name || "", email: user?.email || "" }}
              fields={[
                { name: "name", label: "Name", autoComplete: "name", pattern: /^.{2,60}$/, patternMessage: "Enter your name" },
                { ...emailField, full: false },
                { name: "topic", label: "Topic", type: "select", default: "general", full: true, options: [["general", "General question"], ["sales", "Sales and plans"], ["support", "Support"], ["billing", "Billing"]].map(([value, label]) => ({ value, label })) },
                { name: "message", label: "Message", type: "textarea", rows: 6, full: true, pattern: /^[\s\S]{10,2000}$/, patternMessage: "Write between 10 and 2000 characters" },
              ]}
              onSubmit={async (body) => { await publicApi.contact(body); setSent(true); }} />
          )}
        </div>
      </Container>
    </>
  );
};
