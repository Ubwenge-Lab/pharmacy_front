import { render, screen, fireEvent } from '@testing-library/react';
import { Button } from '@/components/ui';

describe('Button interaction spec', () => {
  it('does not fire when loading and carries the 30% focus ring', () => {
    const onClick = jest.fn();
    render(<Button loading onClick={onClick}>Save</Button>);
    const btn = screen.getByRole('button', { name: 'Save' });
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
    expect(btn.className).toContain('focus-visible:outline-action/30');
  });

  it('only hovers or presses when enabled, and dims at 50% when disabled', () => {
    render(<Button disabled>Go</Button>);
    const btn = screen.getByRole('button', { name: 'Go' });
    expect(btn).toBeDisabled();
    expect(btn.className).toContain('enabled:hover:bg-action-press');
    expect(btn.className).toContain('enabled:active:scale-[0.98]');
    expect(btn.className).toContain('disabled:opacity-50');
  });
});
