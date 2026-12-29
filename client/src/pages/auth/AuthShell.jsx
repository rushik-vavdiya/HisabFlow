import { Link, Navigate, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { Logo } from "../../components/layout/AppLayout.jsx";
import { Spinner } from "../../components/common/ui.jsx";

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
    <div className="flex min-h-screen animate-fade flex-col items-center justify-center p-4">
      <Link to="/" className="mb-6"><Logo /></Link>
      <main className="surface w-full max-w-sm p-7">
        <h1 className="text-xl font-semibold text-stone-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-stone-500">{subtitle}</p>}
        <div className="mt-6">{children}</div>
        {footer && <div className="mt-5 border-t border-stone-200 pt-4 text-[13px] text-stone-500">{footer}</div>}
      </main>
      <p className="mt-6 text-xs text-stone-500">© {new Date().getFullYear()} HisabFlow</p>
    </div>
  );
};
