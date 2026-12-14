self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const slug = encodeURIComponent(event.notification.data)
  event.waitUntil(self.clients.openWindow(`/account/events/${slug}?tab=board`))
})
