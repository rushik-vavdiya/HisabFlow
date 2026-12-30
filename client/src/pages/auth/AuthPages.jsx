import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { AuthShell } from "./AuthShell.jsx";
import { emailField, otpField, passwordField } from "./fields.js";
import { AppForm } from "../../components/forms/FormFields.jsx";
import { authApi, login, verifyEmail } from "../../features/auth/authSlice.js";
import { runAction } from "../../utils/runAction.js";
import { whenIdle } from "../../app/page.jsx";

const linkClass = "link";

export const LoginPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  // Fetches the app behind the login page while the form is being filled in
  useEffect(() => {
    const timer = whenIdle(() => {
      import("../../app/PrivateRoutes.jsx").catch(() => {});
      import("../../components/layout/AppLayout.jsx").catch(() => {});
    });
    return () => clearTimeout(timer);
  }, []);

  const handleLogin = async (body) => {
    import("../dashboard/DashboardPage.jsx").catch(() => {});
    const result = await dispatch(login(body));
    if (result.error) {
      if (result.payload?.code === "EMAIL_NOT_VERIFIED") navigate("/verify-email", { state: { ...location.state, email: body.email } });
      throw new Error(result.payload?.message);
    }
  };

  return (
    <AuthShell title="Welcome back." subtitle="Pick up your ledger where you left it." quote={["The books are", "where you left them."]} footer={<>New to HisabFlow? <Link className={linkClass} to="/register" state={location.state}>Create an account</Link></>}>
      <AppForm block fields={[emailField, { name: "password", label: "Password", type: "password", full: true, autoComplete: "current-password" }]} onSubmit={handleLogin} submitLabel="Log in">
        <Link to="/forgot-password" className={`block text-sm ${linkClass}`}>Forgot password?</Link>
      </AppForm>
    </AuthShell>
  );
};

export const RegisterPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <AuthShell step={1} title="Open your ledger." subtitle="Free to start. No card needed." quote={["A fresh page", "for your hisab."]} footer={<>Already have an account? <Link className={linkClass} to="/login" state={location.state}>Log in</Link></>}>
      <AppForm block
        fields={[{ name: "name", label: "Full name", full: true, autoComplete: "name" }, emailField, { name: "phone", label: "Phone (optional)", type: "tel", required: false, full: true }, passwordField()]}
        submitLabel="Create account" success="Check your email for the verification code"
        onSubmit={async (body) => {
          const { email } = await authApi.register(body);
          navigate("/verify-email", { state: { ...location.state, email } });
        }} />
    </AuthShell>
  );
};

export const VerifyEmailPage = () => {
  const dispatch = useDispatch();
  const email = useLocation().state?.email || "";
  return (
    <AuthShell step={2} title="Check your inbox." subtitle="Enter the 6-digit code we just sent you." quote={["One small code,", "then you're in."]}>
      <AppForm block fields={[emailField, otpField]} defaults={{ email }} submitLabel="Verify" success="Email verified"
        onSubmit={async (body) => {
          const result = await dispatch(verifyEmail(body));
          if (result.error) throw new Error(result.payload?.message);
        }}>
        {(values) => (
          <button type="button" className={`text-sm ${linkClass}`} onClick={() => runAction(() => authApi.resendVerification(values.email), "A new code is on its way")}>Resend code</button>
        )}
      </AppForm>
    </AuthShell>
  );
};

export const ForgotPasswordPage = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  return (
    <AuthShell quote={["Locked out?", "It happens to everyone."]} title={email ? "Set a new password." : "Forgot it? No problem."} subtitle={email ? `If ${email} has an account, we sent a reset code.` : "We'll email you a reset code."}
      footer={<Link className={linkClass} to="/login">Back to login</Link>}>
      {email ? (
        <AppForm block key="reset" fields={[otpField, passwordField("password", "New password")]} submitLabel="Reset password" success="Password changed. Please log in."
          onSubmit={async (body) => {
            await authApi.resetPassword({ ...body, email });
            navigate("/login");
          }} />
      ) : (
        <AppForm block key="forgot" fields={[emailField]} submitLabel="Send code"
          onSubmit={async (body) => {
            await authApi.forgotPassword(body.email);
            setEmail(body.email);
          }} />
      )}
    </AuthShell>
  );
};
