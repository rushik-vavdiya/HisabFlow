// Adds preload hints to index.html: the main Latin fonts for every page, and the code of the page being opened.

const FONTS = [/^plus-jakarta-sans-latin-wght-normal/, /^geist-latin-wght-normal/];

const SITE = "src/pages/site/SitePages.jsx";
const AUTH = ["src/pages/auth/AuthPages.jsx", "axios"];
const PUBLIC_PAGES = {
  "/": [SITE], "/pricing": [SITE], "/about": [SITE], "/faq": [SITE],
  "/contact": ["src/pages/site/ContactPage.jsx"],
  "/login": AUTH, "/register": AUTH, "/verify-email": AUTH, "/forgot-password": AUTH,
};

const APP = ["src/app/PrivateRoutes.jsx", "src/components/layout/AppLayout.jsx", "axios"];
const APP_PAGES = {
  "/dashboard": ["src/pages/dashboard/DashboardPage.jsx"],
  "/transactions": ["src/pages/transactions/TransactionsPage.jsx"],
  "/income": ["src/pages/transactions/TransactionsPage.jsx"],
  "/expenses": ["src/pages/transactions/TransactionsPage.jsx"],
  "/accounts": ["src/pages/accounts/AccountsPage.jsx"],
  "/bills": ["src/pages/bills/BillsPage.jsx"],
  "/loans": ["src/pages/loans/LoansPage.jsx"],
  "/invoices": ["src/pages/business/InvoicesPage.jsx"],
  "/reports": ["src/pages/reports/ReportsPage.jsx"],
};

// Runs in the page before anything else, so it stays small
const loader = (routes, app) => `(function(r,a){var p=location.pathname.replace(/(.)\\/+$/,"$1"),f=r[p];` +
  `if(!f&&localStorage.getItem("hisabflow.workspace"))f=a;` +
  `(f||[]).forEach(function(h){var l=document.createElement("link");l.rel="modulepreload";l.href=h;document.head.appendChild(l)})` +
  `})(${JSON.stringify(routes)},${JSON.stringify(app)})`;

export const preloadHints = () => ({
  name: "hisabflow-preload-hints",
  apply: "build",
  transformIndexHtml: {
    order: "post",
    handler(html, { bundle }) {
      if (!bundle) return undefined;
      const files = Object.values(bundle);
      const chunks = files.filter((file) => file.type === "chunk");
      const entry = chunks.find((chunk) => chunk.isEntry);
      const find = (source) => {
        const match = chunks.find((chunk) => chunk.isDynamicEntry && chunk.facadeModuleId
          && chunk.facadeModuleId.replace(/\\/g, "/").includes(source === "axios" ? "/node_modules/axios/" : `/${source}`));
        if (!match) throw new Error(`Preload hints: no chunk for ${source}`);
        return match;
      };
      // A chunk with everything it statically imports
      const closure = (fileName, seen = new Set()) => {
        if (!seen.has(fileName)) {
          seen.add(fileName);
          bundle[fileName].imports.forEach((name) => bundle[name] && closure(name, seen));
        }
        return seen;
      };
      const loaded = closure(entry.fileName);
      const hintsFor = (sources) => {
        const names = new Set(sources.flatMap((source) => [...closure(find(source).fileName)]));
        return [...names].filter((name) => !loaded.has(name)).map((name) => `/${name}`);
      };
      const routes = Object.fromEntries([
        ...Object.entries(PUBLIC_PAGES).map(([path, sources]) => [path, hintsFor(sources)]),
        ...Object.entries(APP_PAGES).map(([path, sources]) => [path, hintsFor([...APP, ...sources])]),
      ]);
      const fonts = FONTS.map((pattern) => files.find((file) => file.type === "asset" && pattern.test(file.fileName.split("/").pop())));
      if (fonts.some((font) => !font)) throw new Error("Preload hints: a main font file is missing");
      return [
        { tag: "script", children: loader(routes, hintsFor(APP)), injectTo: "head-prepend" },
        ...fonts.map((font) => ({ tag: "link", attrs: { rel: "preload", as: "font", type: "font/woff2", href: `/${font.fileName}`, crossorigin: true }, injectTo: "head" })),
      ];
    },
  },
});
