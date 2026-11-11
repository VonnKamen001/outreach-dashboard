// If one page crashes, show a short message with a way out instead of a blank panel.
import { Component } from "react";
import { Link } from "react-router-dom";

export default class PageBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error("Page crashed:", error, info?.componentStack); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="tile mx-auto mt-10 max-w-md rounded-[22px] p-6 text-center">
        <p className="text-[15px] font-medium">This page hit a snag.</p>
        <p className="faint mt-1 text-[12px]">{String(this.state.error?.message || this.state.error).slice(0, 160)}</p>
        <div className="mt-4 flex justify-center gap-2">
          <button onClick={() => window.location.reload()} className="rounded-full bg-accent px-4 py-1.5 text-[12px] font-medium text-white">Reload</button>
          <Link to="/dashboard" onClick={() => this.setState({ error: null })} className="tile rounded-full px-4 py-1.5 text-[12px] font-medium">Go to Overview</Link>
        </div>
      </div>
    );
  }
}
