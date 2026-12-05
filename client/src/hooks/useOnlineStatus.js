import { useSyncExternalStore } from 'react'

function subscribe(onChange) {
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)
  return () => {
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
  }
}

// True while the browser has a network connection.
export default function useOnlineStatus() {
  return useSyncExternalStore(subscribe, () => window.navigator.onLine, () => true)
}
