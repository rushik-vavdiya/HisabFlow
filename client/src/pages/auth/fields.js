export const passwordField = (name = "password", label = "Password") => ({
  name, label, type: "password", full: true, autoComplete: "new-password",
  pattern: /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/, patternMessage: "Use 8+ characters with a letter and a number",
});
export const emailField = { name: "email", label: "Email", type: "email", full: true, autoComplete: "email", pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, patternMessage: "Enter a valid email" };
export const otpField = { name: "otp", label: "6-digit code", full: true, autoComplete: "one-time-code", pattern: /^\d{6}$/, patternMessage: "Enter the 6-digit code" };
