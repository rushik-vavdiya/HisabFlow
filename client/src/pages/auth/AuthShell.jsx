import { Link, Navigate, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { Logo } from "../../components/layout/AppLayout.jsx";
import { Spinner } from "../../components/common/ui.jsx";

const SAMPLE = [
  ["01", "Opening balance", "", "1,20,000"],
  ["03", "Salary", "+85,000", "2,05,000"],
  ["05", "Rent", "−22,000", "1,83,000"],
  ["08", "Electricity", "−1,840", "1,81,160"],
  ["10", "Car loan EMI", "−9,650", "1,71,510"],
];

export const passwordField = (name = "password", label = "Password") => ({
  name, label, type: "password", full: true, autoComplete: "new-password",
  pattern: /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/, patternMessage: "Use 8+ characters with a letter and a number",
});
export const emailField = { name: "email", label: "Email", type: "email", full: true, autoComplete: "email", pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, patternMessage: "Enter a valid email" };
export const otpField = { name: "otp", label: "6-digit code", full: true, autoComplete: "one-time-code", pattern: /^\d{6}$/, patternMessage: "Enter the 6-digit code" };

export const AuthShell = ({ title, subtitle, children, footer }) => {
  const { user, ready } = useSelector((state) => state.auth);
  const location = useLocation();
  if (!ready) return <Spinner />;
  if (user) return <Navigate to={location.state?.from || "/dashboard"} replace />;

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="hidden flex-col justify-between border-r border-stone-200 bg-canvas p-12 lg:flex">
        <Link to="/" className="self-start"><Logo /></Link>
        <div className="max-w-md">
          <h2 className="font-serif text-4xl font-semibold leading-[1.15] tracking-tight text-stone-900">Keep the books for your home and your business.</h2>
          <p className="mt-4 text-sm leading-relaxed text-stone-600">Accounts, bills, loans and invoices recorded in one ledger. Corrections are posted as reversals, so the history stays intact.</p>
          <table className="mt-10 w-full border-y border-stone-300 text-[13px]" aria-hidden="true">
            <thead>
              <tr className="eyebrow border-b border-stone-200 text-left">
                <th className="py-2 font-medium">Day</th><th className="py-2 font-medium">Entry</th><th className="py-2 text-right font-medium">Amount</th><th className="py-2 text-right font-medium">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200">
              {SAMPLE.map(([day, entry, amount, balance]) => (
                <tr key={day}>
                  <td className="py-2 font-mono text-xs text-stone-500">{day}</td>
                  <td className="py-2 text-stone-800">{entry}</td>
                  <td className={`py-2 text-right font-mono text-xs ${amount.startsWith("+") ? "text-emerald-700" : "text-red-700"}`}>{amount}</td>
                  <td className="py-2 text-right font-mono text-xs text-stone-800">{balance}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-stone-500">© {new Date().getFullYear()} HisabFlow</p>
      </aside>
      <main className="flex items-center justify-center bg-surface p-6 sm:p-10">
        <div className="w-full max-w-sm">
          <div className="mb-10 lg:hidden"><Link to="/" className="inline-block"><Logo /></Link></div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-stone-900">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-stone-500">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-6 text-[13px] text-stone-500">{footer}</div>}
        </div>
      </main>
    </div>
  );
};
