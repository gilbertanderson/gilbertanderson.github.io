import { Component, type ReactNode } from 'react';

/** three.js needs WebGL 2. Without it the page keeps the flat blocks and loads no 3D code. */
export function hasWebGL(): boolean {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}

/**
 * Drops a decorative 3D layer that fails (a chunk or image that will not load, WebGL refusing to
 * start) instead of letting the error unmount the whole page.
 */
export class Safe3D extends Component<{ children: ReactNode; onFail?: () => void }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFail?.();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
