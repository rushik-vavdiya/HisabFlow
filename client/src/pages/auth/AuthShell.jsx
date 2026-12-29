import { Link, Navigate, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { ArrowLeft } from "lucide-react";
import { Logo } from "../../components/layout/AppLayout.jsx";
import { Spinner } from "../../components/common/ui.jsx";
import { useCountUp } from "../../hooks/useMotion.js";

export const passwordField = (name = "password", label = "Password") => ({
  name, label, type: "password", full: true, autoComplete: "new-password",
  pattern: /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/, patternMessage: "Use 8+ characters with a letter and a number",
});
export const emailField = { name: "email", label: "Email", type: "email", full: true, autoComplete: "email", pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, patternMessage: "Enter a valid email" };
export const otpField = { name: "otp", label: "6-digit code", full: true, autoComplete: "one-time-code", pattern: /^\d{6}$/, patternMessage: "Enter the 6-digit code" };

const RECEIPT = [["Opening balance", "1,20,000"], ["Salary", "+90,000"], ["Rent", "−25,000"], ["EMI 14/60", "−9,610"], ["Groceries", "−6,400"]];

// A receipt that prints out of a slot, line by line
const Receipt = () => {
  const total = useCountUp(168990, 2400);
  return (
    <div className="relative mx-auto w-[300px]" aria-hidden="true">
      <div className="relative z-10 h-4 rounded-full bg-black shadow-[inset_0_2px_4px_rgb(0_0_0/0.6)] ring-1 ring-white/10" />
      <div className="-mt-2 overflow-hidden px-3">
        <div className="animate-[print_2.2s_0.3s_cubic-bezier(0.22,1,0.36,1)_backwards] bg-[#fffdf8] px-6 pb-8 pt-7 font-mono text-[12px] text-stone-800 shadow-pop [clip-path:polygon(0_0,100%_0,100%_calc(100%-8px),95%_100%,90%_calc(100%-8px),85%_100%,80%_calc(100%-8px),75%_100%,70%_calc(100%-8px),65%_100%,60%_calc(100%-8px),55%_100%,50%_calc(100%-8px),45%_100%,40%_calc(100%-8px),35%_100%,30%_calc(100%-8px),25%_100%,20%_calc(100%-8px),15%_100%,10%_calc(100%-8px),5%_100%,0_calc(100%-8px))]" style={{ color: "#282621" }}>
          <p className="text-center font-display text-[21px] font-extrabold leading-none tracking-[-0.03em]" style={{ color: "#171613" }}>Hisabflow</p>
          <p className="mt-1 text-center text-[10px] uppercase tracking-[0.2em]" style={{ color: "#6f695d" }}>Statement · Dec 2026</p>
          <div className="my-4 border-t border-dashed" style={{ borderColor: "#cbc4b6" }} />
          {RECEIPT.map(([k, v], i) => (
            <p key={k} className="ink-row flex justify-between py-1" style={{ animationDelay: `${1100 + i * 180}ms` }}><span>{k}</span><span>{v}</span></p>
          ))}
          <div className="my-4 border-t border-dashed" style={{ borderColor: "#cbc4b6" }} />
          <p className="flex items-baseline justify-between"><span className="uppercase tracking-wider">Balance</span><span className="text-[18px] font-medium" style={{ color: "#171613" }}>₹{total.toLocaleString("en-IN")}</span></p>
          <div className="mt-5 flex h-8 items-end gap-[2px] opacity-80">
            {Array.from({ length: 44 }, (_, i) => <span key={i} className="flex-1" style={{ height: `${40 + ((i * 37) % 60)}%`, background: "#171613", opacity: i % 3 ? 1 : 0.4 }} />)}
          </div>
        </div>
      </div>
      <div className="stamp absolute -right-12 bottom-0 flex size-20 rotate-[-14deg] items-center justify-center rounded-full border-2 border-coral text-coral [animation-delay:2.8s]">
        <span className="display text-[20px]">Paid</span>
      </div>
    </div>
  );
};

const Step = ({ n, current }) => (
  <span className={`h-1 flex-1 rounded-full transition-all duration-700 ${n <= current ? "bg-stone-900" : "bg-stone-200"}`} />
);

export const AuthShell = ({ title, subtitle, children, footer, quote, step }) => {
  const { user, ready } = useSelector((state) => state.auth);
  const location = useLocation();
  if (!ready) return <Spinner />;
  if (user) return <Navigate to={location.state?.from || "/dashboard"} replace />;
  const [line1, line2] = quote || ["Every rupee,", "accounted for."];

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="grain relative hidden overflow-hidden bg-night text-paper lg:flex lg:flex-col">
        <div aria-hidden="true" className="absolute inset-0 opacity-[0.06] [background-image:repeating-linear-gradient(to_bottom,transparent_0_39px,currentColor_39px_40px)]" />
        <span aria-hidden="true" className="absolute inset-y-0 left-16 w-px bg-coral/40" />
        <div className="relative flex items-center justify-between px-12 pt-10 [&_rect]:fill-paper [&_path]:stroke-night [&_span]:text-paper [&_em]:text-mustard">
          <Link to="/"><Logo /></Link>
        </div>
        <div className="relative flex flex-1 items-center justify-center px-12 py-10"><Receipt /></div>
        <div className="relative px-12 pb-12">
          <p className="display text-[52px] xl:text-[64px]">
            <span className="split-line"><span style={{ animationDelay: "300ms" }}>{line1}</span></span><br />
            <span className="split-line"><span style={{ animationDelay: "420ms" }}><em className="text-mustard">{line2}</em></span></span>
          </p>
          <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.14em] text-paper/50">Accounts · Bills · Loans · Budgets · Invoices</p>
        </div>
      </aside>

      <div className="grain relative flex min-h-screen flex-col">
        <div className="flex items-center justify-between px-6 pt-6 sm:px-10 sm:pt-8">
          <Link to="/" className="lg:hidden"><Logo /></Link>
          <Link to="/" className="group ml-auto inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-stone-500 hover:text-stone-900">
            <ArrowLeft className="size-3.5 transition-transform duration-300 group-hover:-translate-x-1" /> Back to site
          </Link>
        </div>
        <main className="flex flex-1 items-center justify-center px-6 py-12 sm:px-10">
          <div className="w-full max-w-[400px]">
            {step && (
              <div className="mb-10 animate-fade">
                <div className="flex gap-2"><Step n={1} current={step} /><Step n={2} current={step} /><Step n={3} current={step} /></div>
                <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.12em] text-stone-500">Step {step} of 3 · {["Your details", "Verify email", "Start recording"][step - 1]}</p>
              </div>
            )}
            <h1 className="display text-[48px] text-stone-900 sm:text-[56px]"><span className="split-line"><span>{title}</span></span></h1>
            {subtitle && <p className="mt-3 animate-fade text-[15px] text-stone-500 [animation-delay:200ms]">{subtitle}</p>}
            <div className="mt-9 animate-rise [animation-delay:250ms]">{children}</div>
            {footer && <div className="mt-8 animate-fade border-t border-stone-200 pt-6 text-[14px] text-stone-500 [animation-delay:400ms]">{footer}</div>}
          </div>
        </main>
        <p className="px-6 pb-6 font-mono text-[10px] uppercase tracking-[0.12em] text-stone-400 sm:px-10">© {new Date().getFullYear()} HisabFlow · Your data stays yours</p>
      </div>
    </div>
  );
};
