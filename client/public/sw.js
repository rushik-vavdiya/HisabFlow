// Shows push notifications, also while the site is closed
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data?.json() ?? {};
  } catch {
    data = { body: event.data?.text() };
  }
  event.waitUntil(self.registration.showNotification(data.title || "HisabFlow", {
    body: data.body,
    tag: data.tag,
    data: { url: data.url || "/dashboard" },
  }));
});

// Opens the page the notification is about, reusing an open tab if there is one
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/dashboard", self.location.origin).href;
  event.waitUntil((async () => {
    const [tab] = await self.clients.matchAll({ type: "window" });
    if (!tab) return self.clients.openWindow(url);
    await tab.focus();
    return tab.navigate(url).catch(() => self.clients.openWindow(url));
  })());
});
