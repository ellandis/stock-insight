import { useState } from 'react'
import useInstallPrompt from '../hooks/useInstallPrompt'

export default function InstallButton() {
  const { canInstall, install, installed, isIos } = useInstallPrompt()
  const [showIosHint, setShowIosHint] = useState(false)

  if (installed) return null

  if (canInstall) {
    return (
      <button type="button" className="install" onClick={install}>
        Install app
      </button>
    )
  }

  if (isIos) {
    return (
      <div className="install-wrap">
        <button type="button" className="install" onClick={() => setShowIosHint((v) => !v)}>
          Install app
        </button>
        {showIosHint && (
          <p className="install-hint" role="status">
            In Safari, tap the Share button, then <strong>Add to Home Screen</strong>.
          </p>
        )}
      </div>
    )
  }

  return null
}
