import useOnlineStatus from '../hooks/useOnlineStatus'

export default function OfflineBanner() {
  const online = useOnlineStatus()
  if (online) return null
  return (
    <p className="offline" role="status">
      You’re offline. Showing the last data you viewed; prices may be out of date.
    </p>
  )
}
