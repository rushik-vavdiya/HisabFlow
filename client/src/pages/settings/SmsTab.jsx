import { Badge, Button, Card, EmptyState, Spinner } from "../../components/common/ui.jsx";
import { confirmAction } from "../../components/common/Modal.jsx";
import { AppForm } from "../../components/forms/FormFields.jsx";
import { lendingApi } from "../../features/lending/lendingSlice.js";
import { runAction, useLoader } from "../../hooks/useApp.js";

const STEPS = [
  <>Install <a href="https://sms-gate.app/" target="_blank" rel="noreferrer" className="link">SMSGate</a> on an Android phone that has your SIM.</>,
  <>Open it, turn on <b>Cloud Server</b> and tap <b>Start Service</b>.</>,
  <>Copy the username and password it shows into this page.</>,
  <>Send a test message to your own number.</>,
];

export const SmsTab = () => {
  const { data, error, reload } = useLoader(() => lendingApi.smsSettings(), []);
  if (error) return <EmptyState title={error} />;
  if (!data) return <Spinner />;

  const remove = async () => {
    if (await confirmAction("Remove the saved SMS login? Automatic SMS will stop.", { confirmLabel: "Remove" })) {
      await runAction(() => lendingApi.removeSmsSettings(), "Removed");
      reload();
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card title="SMS gateway" subtitle="Reminders are sent from your own phone and SIM"
        action={<Badge status={data.configured ? "active" : "pending"}>{data.configured ? "Connected" : "Not set up"}</Badge>}>
        {data.source === "server" && <p className="mb-4 text-xs text-stone-500">Using the login set on the server. Saving one here replaces it.</p>}
        <AppForm key={data.username} submitLabel="Save login" success="SMS login saved" defaults={{ username: data.username }}
          fields={[
            { name: "username", label: "Username", full: true, autoComplete: "off" },
            { name: "password", label: data.source === "saved" ? "Password (enter again to change)" : "Password", type: "password", full: true, autoComplete: "new-password" },
          ]}
          onSubmit={async (body) => { await lendingApi.saveSmsSettings(body); reload(); }} />
        {data.source === "saved" && <Button className="mt-3" size="sm" variant="ghost" onClick={remove}>Remove login</Button>}
      </Card>
      <div className="space-y-6">
        <Card title="How to set it up">
          <ol className="list-decimal space-y-2 pl-5 text-[13px] text-stone-600">
            {STEPS.map((step, i) => <li key={i}>{step}</li>)}
          </ol>
          <p className="mt-3 text-xs text-stone-500">The phone must stay on with internet. Messages pass through the SMSGate server.</p>
        </Card>
        {data.configured && (
          <Card title="Send a test">
            <AppForm submitLabel="Send test SMS" success="Test SMS passed to your phone"
              fields={[{ name: "phone", label: "Mobile number", full: true, placeholder: "98765 43210" }]}
              onSubmit={(body) => lendingApi.testSms(body)} />
          </Card>
        )}
      </div>
    </div>
  );
};
