import { useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { ArrowUpRight, CreditCard, Headset, Receipt } from "lucide-react";
import { Bento, Container, PageIntro, Reveal } from "./SiteLayout.jsx";
import { AppForm } from "../../components/forms/FormFields.jsx";
import { Button } from "../../components/common/ui.jsx";
import { publicApi } from "../../features/subscriptions/subscriptionSlice.js";
import { emailField } from "../auth/fields.js";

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
