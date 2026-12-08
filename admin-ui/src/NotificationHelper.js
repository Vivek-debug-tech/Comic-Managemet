const subscribers = new Set()

export function notify(payload) {
  try {
    subscribers.forEach(fn => fn(payload))
  } catch (e) {
    console.error('notify error', e)
  }
}

export function subscribe(fn) {
  subscribers.add(fn)
  return () => subscribers.delete(fn)
}

export default { notify, subscribe }
