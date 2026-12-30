import { lazy, Suspense, useState } from "react";

// Page files get new names on each deploy, so a tab opened before one can no longer fetch them. Reloading gets the
// new version; the time limit stops a reload loop when the file is missing for another reason.
const reloadForNewVersion = (error) => {
  if (!navigator.onLine || Date.now() - Number(sessionStorage.getItem("hisabflow.reloaded")) < 30000) throw error;
  sessionStorage.setItem("hisabflow.reloaded", String(Date.now()));
  window.location.reload();
  return new Promise(() => {});
};

// Loads a named page export on demand. A page whose code is already here renders straight away, without a fallback.
export const page = (loader, name) => {
  let loaded = null;
  const load = () => loader().then((module) => { loaded = module[name]; return { default: loaded }; });
  const Lazy = lazy(() => load().catch(reloadForNewVersion));
  const Page = (props) => {
    const [Component] = useState(() => loaded || Lazy);
    return <Component {...props} />;
  };
  Page.preload = load;
  return Page;
};

// Runs once the page has settled, so it does not compete with what the user is waiting for
export const whenIdle = (task) => setTimeout(() => {
  if (window.requestIdleCallback) window.requestIdleCallback(task, { timeout: 4000 });
  else task();
}, 1500);

// A component whose code stays out of the page's own bundle
export const onDemand = (loader, name) => {
  const Content = page(loader, name);
  const Deferred = (props) => <Suspense fallback={null}><Content {...props} /></Suspense>;
  Deferred.preload = Content.preload;
  return Deferred;
};

// A dialog. Its code is fetched in quiet moments, so it opens straight away.
export const dialog = (loader, name) => {
  whenIdle(() => loader().catch(() => {}));
  return onDemand(loader, name);
};
