// Part of the service worker (see vite.config.ts): shows reminders and opens the cards.
self.addEventListener('push', (event) => {
  let message = {}
  try {
    message = event.data.json()
  } catch {
    // Browsers want something to be shown for every push.
  }
  event.waitUntil(
    self.registration.showNotification(message.title || 'Đến giờ ôn thẻ', {
      body: message.body,
      icon: '/icons/icon-192.png',
      lang: 'vi',
      // A newer reminder takes the place of the old one.
      tag: 'review',
      renotify: true,
      data: { url: message.url || '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data.url, self.location.origin)
  // Only pages of this app.
  const target = url.origin === self.location.origin ? url.href : self.location.origin
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(async (pages) => {
      const page = pages[0]
      if (!page) return self.clients.openWindow(target)
      await page.focus().catch(() => {})
      return page.navigate(target)
    }),
  )
})
