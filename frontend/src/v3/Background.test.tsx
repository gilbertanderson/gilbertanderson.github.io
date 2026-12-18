import { act, render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Background from './Background';

vi.mock('./Blocks3D', () => ({
  default: () => {
    throw new Error('no 3D');
  },
}));
vi.mock('./Scene3D', () => ({ default: () => <div data-testid="scene-3d" /> }));

const show = () =>
  render(
    <ThemeProvider theme={createTheme()}>
      <p>page text</p>
      <Background />
    </ThemeProvider>,
  );

/** jsdom has no WebGL; this stands in for a browser that does. */
const withWebGL = () =>
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(((type: string) => (type === 'webgl2' ? {} : null)) as never);

afterEach(() => vi.restoreAllMocks());

describe('3D background', () => {
  it('loads no 3D without WebGL and keeps the flat blocks', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    show();
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByTestId('blocks-background')).toBeInTheDocument();
    expect(screen.queryByTestId('scene-3d')).not.toBeInTheDocument();
  });

  it('waits for the first paint before loading 3D', async () => {
    withWebGL();
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frames.push(callback);
      return frames.length;
    });
    show();

    expect(screen.queryByTestId('scene-3d')).not.toBeInTheDocument();
    act(() => frames.splice(0).forEach((frame) => frame(0)));
    expect(screen.queryByTestId('scene-3d')).not.toBeInTheDocument();
    act(() => frames.splice(0).forEach((frame) => frame(16)));
    await waitFor(() => expect(screen.getByTestId('scene-3d')).toBeInTheDocument());
  });

  it('keeps the page and the other layer when one 3D part fails', async () => {
    withWebGL();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    show();
    await waitFor(() => expect(screen.getByTestId('scene-3d')).toBeInTheDocument());
    expect(screen.getByTestId('blocks-background')).toBeInTheDocument();
    expect(screen.getByText('page text')).toBeInTheDocument();
  });
});
