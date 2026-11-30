import { PublicHeader } from '../../components/PublicLayout'
import { Button } from '../../components/ui'
import { useTitle } from '../../hooks/useTitle'

export default function NotFound() {
  useTitle('Page not found')
  return (
    <div className="min-h-screen">
      <PublicHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-xl px-4 py-24 text-center outline-none">
        <p className="display text-7xl text-omr">404</p>
        <h1 className="mt-4 text-2xl font-bold">This page doesn't exist</h1>
        <p className="mt-2 text-ink-soft">The link may be old or mistyped.</p>
        <Button className="mt-6" to="/">
          Go to the home page
        </Button>
      </main>
    </div>
  )
}
