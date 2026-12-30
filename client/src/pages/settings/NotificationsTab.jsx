import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import { Button, Card } from "../../components/common/ui.jsx";
import { AppForm } from "../../components/forms/FormFields.jsx";
import { fetchWorkspaces, selectCurrentWorkspace, workspaceApi } from "../../features/workspace/workspaceSlice.js";
import { runAction, useCan } from "../../hooks/useApp.js";
import { currentSubscription, disablePush, enablePush, pushSupported, sendTestPush } from "../../services/push.js";
import { toRupees } from "../../utils/format.js";

const DeviceCard = () => {
  const [enabled, setEnabled] = useState(null);
  const [busy, setBusy] = useState(false);
  const supported = pushSupported();
  const check = () => currentSubscription().then((subscription) => setEnabled(Boolean(subscription) && Notification.permission === "granted"));
  useEffect(() => { check().catch(() => setEnabled(false)); }, []);

  const run = async (action, message) => {
    setBusy(true);
    await runAction(action, message);
    await check().catch(() => {});
    setBusy(false);
  };

  return (
    <Card title="This device" subtitle="Get reminders and balance alerts even when the site is closed">
      {!supported ? (
        <p className="text-sm text-stone-600">This browser cannot show push notifications. On iPhone, use Share → Add to Home Screen, then open the app from there.</p>
      ) : (
        <>
          <p className="mb-4 text-sm text-stone-600">{enabled === null ? "Checking…" : enabled ? "Notifications are on." : "Notifications are off."}</p>
          <div className="flex flex-wrap gap-2">
            {enabled ? (
              <>
                <Button disabled={busy} onClick={() => run(sendTestPush, "Test notification sent")}>Send test</Button>
                <Button variant="secondary" disabled={busy} onClick={() => run(disablePush, "Notifications turned off")}>Turn off</Button>
              </>
            ) : (
              <Button disabled={busy || enabled === null} onClick={() => run(enablePush, "Notifications turned on")}>Turn on notifications</Button>
            )}
          </div>
        </>
      )}
    </Card>
  );
};

const BalanceAlertCard = () => {
  const dispatch = useDispatch();
  const workspace = useSelector(selectCurrentWorkspace);
  return (
    <Card title="Balance alert" subtitle="Alerts you each time your total bank, cash and wallet balance falls by this amount. Enter 0 to turn it off.">
      <AppForm key={workspace?.id} success="Balance alert saved"
        defaults={{ balanceAlertStep: String(toRupees(workspace?.balanceAlertStep ?? 0)) }}
        fields={[{ name: "balanceAlertStep", label: "Alert every time it drops by (₹)", type: "money", allowZero: true, full: true }]}
        onSubmit={async (body) => { await workspaceApi.update(body); dispatch(fetchWorkspaces()); }} />
    </Card>
  );
};

export const NotificationsTab = () => {
  const can = useCan();
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <DeviceCard />
      {can("workspace") && <BalanceAlertCard />}
    </div>
  );
};
