import { useEffect, useState } from 'react'

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true

// Chrome and Edge fire `beforeinstallprompt` when the app can be installed.
// We hold on to that event and replay it when the user clicks our button.
export default function useInstallPrompt() {
  const [promptEvent, setPromptEvent] = useState(null)
  const [installed, setInstalled] = useState(isStandalone)

  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault() // stop the browser's own mini-bar; we show a button instead
      setPromptEvent(e)
    }
    const onInstalled = () => {
      setInstalled(true)
      setPromptEvent(null)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  async function install() {
    if (!promptEvent) return
    promptEvent.prompt()
    await promptEvent.userChoice // the event can only be used once, accepted or not
    setPromptEvent(null)
  }

  // iPhones and iPads never fire the event: installing is a manual step in Safari.
  const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent)

  return { canInstall: Boolean(promptEvent), install, installed, isIos }
}
