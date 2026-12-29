import { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { fetchWorkspaces, selectCurrentWorkspace, workspaceApi } from "../../features/workspace/workspaceSlice.js";
import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { Button, EmptyState, PageSkeleton, Spinner } from "../common/ui.jsx";
import { PLAN_FEATURES } from "../plans/Pricing.jsx";
import { runAction, useCan } from "../../hooks/useApp.js";

// Shows an upgrade notice when the plan does not include a feature
export const FeatureNotice = ({ feature }) => {
  const can = useCan();
  const { overview, error } = useSelector((state) => state.subscriptions);
  if (!overview) return error ? <EmptyState title={error} /> : <PageSkeleton />;
  const unlock = overview.plans.find((p) => p.access?.includes(feature));
  return (
    <div className="surface mx-auto my-10 max-w-lg p-8 text-center">
      <Lock className="mx-auto size-5 text-stone-500" strokeWidth={1.75} />
      <h1 className="mt-4 animate-rise text-2xl font-semibold text-stone-900">{PLAN_FEATURES[feature]}</h1>
      <p className="mt-2 text-sm text-stone-600">
        This isn't included in your {overview.subscription.plan.name} plan.{unlock && ` It's available on ${unlock.name}.`}
      </p>
      <div className="mt-6">
        {can("billing")
          ? <Link to={`/subscription${unlock ? `?plan=${unlock.code}` : ""}`} className="inline-flex h-9 items-center rounded-md bg-brand-600 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-brand-500">View plans</Link>
          : <p className="text-[13px] text-stone-500">Ask the workspace owner to upgrade.</p>}
      </div>
    </div>
  );
};

export const RequireFeature = ({ feature }) => {
  const { overview, error } = useSelector((state) => state.subscriptions);
  if (!overview) return error ? <EmptyState title={error} /> : <PageSkeleton />;
  return overview.subscription.plan.access?.includes(feature) ? <Outlet /> : <FeatureNotice feature={feature} />;
};

// Requires login and loads the user's workspaces
export const ProtectedRoute = ({ needWorkspace = true }) => {
  const dispatch = useDispatch();
  const location = useLocation();
  const { user, ready } = useSelector((state) => state.auth);
  const loaded = useSelector((state) => state.workspace.loaded);
  const current = useSelector(selectCurrentWorkspace);

  useEffect(() => {
    if (user && !loaded) dispatch(fetchWorkspaces());
  }, [dispatch, user, loaded]);

  useEffect(() => {
    if (!user) return undefined;
    import("./AppLayout.jsx");
    import("../../pages/dashboard/DashboardPage.jsx");
    return undefined;
  }, [user]);

  if (!ready) return <Spinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (!needWorkspace) return <Outlet />;
  if (!loaded) return <Spinner />;
  if (!current) {
    const create = async () => {
      if (await runAction(() => workspaceApi.create({ name: "My Workspace" }), "Workspace created")) dispatch(fetchWorkspaces());
    };
    return <EmptyState title="No active workspace"><Button onClick={create}>Create a workspace</Button></EmptyState>;
  }
  return <Outlet />;
};

// Limits a route to a workspace permission or to super admins
export const RequireAccess = ({ permission, superAdmin }) => {
  const user = useSelector((state) => state.auth.user);
  const current = useSelector(selectCurrentWorkspace);
  const allowed = superAdmin ? user.role === "super_admin" : current?.permissions.includes(permission);
  return allowed ? <Outlet /> : <Navigate to="/dashboard" replace />;
};
