import { Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { SiteLayout } from "../pages/site/SiteLayout.jsx";
import { Spinner } from "../components/common/ui.jsx";
import { page } from "./page.jsx";

const HomePage = page(() => import("../pages/site/SitePages.jsx"), "HomePage");
const PricingPage = page(() => import("../pages/site/SitePages.jsx"), "PricingPage");
const AboutPage = page(() => import("../pages/site/SitePages.jsx"), "AboutPage");
const FaqPage = page(() => import("../pages/site/SitePages.jsx"), "FaqPage");
const ContactPage = page(() => import("../pages/site/ContactPage.jsx"), "ContactPage");
const LoginPage = page(() => import("../pages/auth/AuthPages.jsx"), "LoginPage");
const RegisterPage = page(() => import("../pages/auth/AuthPages.jsx"), "RegisterPage");
const VerifyEmailPage = page(() => import("../pages/auth/AuthPages.jsx"), "VerifyEmailPage");
const ForgotPasswordPage = page(() => import("../pages/auth/AuthPages.jsx"), "ForgotPasswordPage");
const PrivateRoutes = page(() => import("./PrivateRoutes.jsx"), "PrivateRoutes");

const PUBLIC_PAGES = {
  "/": HomePage, "/pricing": PricingPage, "/about": AboutPage, "/faq": FaqPage, "/contact": ContactPage,
  "/login": LoginPage, "/register": RegisterPage, "/verify-email": VerifyEmailPage, "/forgot-password": ForgotPasswordPage,
};

export const isPublicPath = (path) => path in PUBLIC_PAGES;

// Fetches the code of the page at a path
export const preloadPage = (path) => (PUBLIC_PAGES[path] || PrivateRoutes).preload();

// Fetches everything the first screen after login is made of, so it opens without a loader for each part
export const preloadApp = () => Promise.all([
  PrivateRoutes.preload(),
  import("./PrivateRoutes.jsx").then((module) => module.preloadShell()),
]);

export const AppRouter = () => (
  <Suspense fallback={<Spinner />}>
    <Routes>
      <Route element={<SiteLayout />}>
        <Route index element={<HomePage />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/faq" element={<FaqPage />} />
        <Route path="/contact" element={<ContactPage />} />
      </Route>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="*" element={<PrivateRoutes />} />
    </Routes>
  </Suspense>
);
