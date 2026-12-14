self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const slug = encodeURIComponent(event.notification.data)
  const query = event.notification.tag.endsWith(':answer') ? '?qa=open' : ''
  event.waitUntil(self.clients.openWindow(`/account/events/${slug}${query}`))
})
