import { Component } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('Unhandled render error:', error, info)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper px-4 py-12 text-ink">
        <div className="panel relative max-w-md overflow-hidden px-6 py-8 text-center sm:px-8">
          <span aria-hidden className="timing-marks absolute inset-y-0 left-0 w-1.5" />
          <div className="mx-auto grid size-12 place-items-center rounded-full bg-omr-wash text-omr">
            <AlertTriangle className="size-6" aria-hidden />
          </div>
          <h1 className="mt-4 text-2xl font-bold wide">Something went wrong</h1>
          <p className="mt-2 text-sm text-ink-soft">
            An unexpected error interrupted this screen. Reloading usually clears it up—your saved progress is safe on the
            server.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex h-10 items-center gap-2 rounded-[6px] bg-pen px-4 text-sm font-semibold text-white hover:bg-pen-dark"
            >
              <RotateCcw className="size-4" /> Reload page
            </button>
            <button
              type="button"
              onClick={() => {
                this.setState({ error: null })
                window.location.assign('/')
              }}
              className="inline-flex h-10 items-center rounded-[6px] border border-rule-strong bg-sheet px-4 text-sm font-semibold text-ink hover:border-ink-soft"
            >
              Go home
            </button>
          </div>
        </div>
      </div>
    )
  }
}
