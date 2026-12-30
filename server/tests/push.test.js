import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestApp, stopTestApp, createUser, rupees } from "./setup.js";

let testPushes;
before(async () => {
  await startTestApp();
  ({ testPushes } = await import("../services/pushService.js"));
});
after(stopTestApp);

const endpoint = "https://fcm.googleapis.com/fcm/send/test-device";
const keys = { p256dh: "test-public-key", auth: "test-auth" };

// The alert and the push are sent after the response, so wait for them
const waitFor = async (check) => {
  for (let i = 0; i < 100 && !check(); i += 1) await new Promise((resolve) => setTimeout(resolve, 50));
  return check();
};
const settle = () => new Promise((resolve) => setTimeout(resolve, 500));
const alerts = () => testPushes.filter((push) => push.title.startsWith("Balance down"));

test("only real push services are accepted", async () => {
  const user = await createUser("push-host@example.com");
  await user.post("/push/subscribe", { endpoint: "https://internal.example.com/x", keys }).expect(400);
  await user.post("/push/subscribe", { endpoint, keys }).expect(200);
  const { publicKey } = await user.ok(user.get("/push/key"));
  assert.ok(publicKey.length > 60);
  await user.ok(user.post("/push/unsubscribe", { endpoint }));
  await user.post("/push/test", {}).expect(400);
});

test("a push goes out each time the balance drops by the step", async () => {
  const user = await createUser("push-balance@example.com");
  await user.ok(user.post("/push/subscribe", { endpoint, keys }));
  const account = await user.ok(user.post("/accounts", { name: "Bank", type: "bank", openingBalance: rupees(10000) }));
  await settle();
  const spend = (value) => user.ok(user.post("/transactions", { type: "expense", account: account.id, amount: rupees(value), category: "Food", date: new Date().toISOString().slice(0, 10) }));

  testPushes.length = 0;
  await spend(600);
  await settle();
  assert.equal(alerts().length, 0);

  await spend(400);
  assert.ok(await waitFor(() => alerts().length === 1));
  assert.match(alerts()[0].body, /9,000/);

  await spend(1000);
  assert.ok(await waitFor(() => alerts().length === 2));

  await user.ok(user.patch("/workspaces/current", { balanceAlertStep: 0 }));
  await spend(3000);
  await settle();
  assert.equal(alerts().length, 2);
});

test("money due today pushes a reminder, and a logged out device gets nothing", async () => {
  const user = await createUser("push-lending@example.com");
  await user.ok(user.post("/push/subscribe", { endpoint: `${endpoint}-2`, keys }));
  testPushes.length = 0;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  await user.ok(user.post("/lending/entries", { kind: "gave", name: "Ravi", amount: rupees(500), date: today, dueDate: today }));
  assert.ok(await waitFor(() => testPushes.some((push) => push.title === "Collect money from Ravi")));
  assert.match(testPushes[0].body, /due today/);

  await user.agent.post("/api/v1/auth/logout").expect(200);
  testPushes.length = 0;
  const { pushToUsers } = await import("../services/pushService.js");
  const { User } = await import("../models/User.js");
  const stored = await User.findOne({ email: "push-lending@example.com" });
  assert.equal(await pushToUsers([stored._id], { title: "x", body: "y" }), 0);
});
