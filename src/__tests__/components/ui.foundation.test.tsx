import { render, screen, fireEvent } from '@testing-library/react';
import { useState } from 'react';
import { Tabs, EmptyState, Progress, SkeletonRows, Tag, SuccessCheck } from '@/components/ui';
import DataTable from '@/components/table/DataTable';
import { useReveal } from '@/hooks/useReveal';

function Harness() {
  const [v, setV] = useState('a');
  return <Tabs items={[{ id: 'a', label: 'One' }, { id: 'b', label: 'Two' }, { id: 'c', label: 'Three' }]} value={v} onChange={setV} />;
}

describe('UI foundation', () => {
  it('Tabs move with arrow keys and wrap', () => {
    render(<Harness />);
    const first = screen.getByRole('tab', { name: 'One' });
    first.focus();
    fireEvent.keyDown(first, { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: 'Three' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Three' }), { key: 'Home' });
    expect(screen.getByRole('tab', { name: 'One' })).toHaveAttribute('aria-selected', 'true');
  });

  it('EmptyState shows its action', () => {
    render(<EmptyState title="No orders" description="Nothing yet" action={<button>Browse</button>} />);
    expect(screen.getByRole('button', { name: 'Browse' })).toBeInTheDocument();
  });

  it('Progress exposes its value', () => {
    render(<Progress value={30} label="Stock" />);
    expect(screen.getByRole('progressbar', { name: 'Stock' })).toHaveAttribute('aria-valuenow', '30');
  });

  it('Skeleton rows announce loading', () => {
    render(<SkeletonRows rows={2} />);
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
  });

  it('Tag has caution and brass tones', () => {
    render(<><Tag tone="caution">Low</Tag><Tag tone="brass">New</Tag></>);
    expect(screen.getByText('Low').className).toContain('text-amber');
  });

  it('DataTable labels cells for the stacked-card layout and is keyboard reachable', () => {
    const onRow = jest.fn();
    render(
      <DataTable
        columns={[{ key: 'n', header: 'Name', cell: (r: { n: string }) => r.n }]}
        rows={[{ n: 'Amoxicillin' }]}
        rowKey={(r) => r.n}
        onRowClick={onRow}
        emptyAction={<button>Add</button>}
      />,
    );
    const cell = screen.getByText('Amoxicillin');
    expect(cell.closest('td')).toHaveAttribute('data-label', 'Name');
    const row = cell.closest('tr')!;
    fireEvent.keyDown(row, { key: 'Enter' });
    expect(onRow).toHaveBeenCalledTimes(1);
  });

  it('DataTable marks empty and loading rows as notes, not record cards', () => {
    const cols = [{ key: 'n', header: 'Name', cell: (r: { n: string }) => r.n }];
    const { container, rerender } = render(<DataTable columns={cols} rows={[]} rowKey={(r) => r.n} emptyTitle="Nothing" />);
    expect(screen.getByText('Nothing').closest('tr')).toHaveAttribute('data-note');
    rerender(<DataTable columns={cols} rows={[]} rowKey={(r) => r.n} loading />);
    expect(container.querySelectorAll('tbody tr[data-note]').length).toBe(6);
  });

  it('SuccessCheck is decorative and sized', () => {
    const { container } = render(<SuccessCheck size={30} />);
    const svg = container.querySelector('svg')!;
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('width', '30');
  });

  it('useReveal does nothing under reduced motion', () => {
    window.matchMedia = jest.fn().mockImplementation((q: string) => ({ matches: q.includes('reduce'), addListener: jest.fn(), removeListener: jest.fn() })) as never;
    function Probe() {
      const ref = useReveal();
      return <div ref={ref}><p data-testid="c">x</p></div>;
    }
    render(<Probe />);
    expect(screen.getByTestId('c').className).not.toContain('ev-pending');
  });
});
