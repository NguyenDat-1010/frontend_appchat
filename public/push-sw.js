self.addEventListener('push', (event) => {
  let data;
  try {
    data = event.data?.json();
  } catch {
    return;
  }
  if (!/^[a-f0-9]{24}$/.test(data?.conversationId) || !/^[a-f0-9]{24}$/.test(data?.messageId)) return;

  event.waitUntil(self.registration.showNotification('AppChat', {
    body: 'Bạn có tin nhắn mới',
    tag: `message-${data.messageId}`,
    data: { conversationId: data.conversationId }
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const id = event.notification.data?.conversationId;
  const destination = /^[a-f0-9]{24}$/.test(id) ? `/?conversation=${id}` : '/';
  event.waitUntil((async () => {
    const url = new URL(destination, self.location.origin).href;
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find((client) => client.url === url);
    if (existing) return existing.focus();
    return self.clients.openWindow(url);
  })());
});
