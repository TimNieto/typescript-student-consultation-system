export function startVisiblePolling(
  task: (signal: AbortSignal) => Promise<void>,
  immediate = true, intervalMs = 15000
) {
  let active: AbortController | null = null
  let stopped = false

  async function refresh() {
    if (stopped || document.hidden || active) return

    const controller = new AbortController()
    active = controller

    try {
      await task(controller.signal)
    } finally {
      active = null
    }
  }

  function trigger() {
    void refresh()
  }

  const timer = window.setInterval(trigger, intervalMs)

  window.addEventListener('focus', trigger)
  document.addEventListener('visibilitychange', trigger)

  if (immediate) trigger()

  return () => {
    stopped = true
    active?.abort()
    window.clearInterval(timer)
    window.removeEventListener('focus', trigger)
    document.removeEventListener('visibilitychange', trigger)
  }
}

