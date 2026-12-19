import { Component } from 'react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }
  static getDerivedStateFromError() { return { hasError: true } }
  componentDidCatch() { /* keep production console clean; UI shows recovery */ }
  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary text-xl font-bold text-white">F</span>
        <h1 className="text-xl font-bold">Something went wrong</h1>
        <p className="max-w-md text-sm text-muted-foreground">FocusFlow hit an unexpected error. Your saved data is safe — reload the page to continue.</p>
        <button type="button" onClick={() => window.location.reload()}
          className="mt-2 inline-flex h-10 items-center rounded-lg bg-primary px-5 text-sm font-medium text-white hover:opacity-90">
          Reload FocusFlow
        </button>
      </div>
    )
  }
}
