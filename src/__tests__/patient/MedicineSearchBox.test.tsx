import React, { useState } from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';

const mockGet = jest.fn();
jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: { get: (...a: unknown[]) => mockGet(...a) },
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (k: string, o?: any) =>
      typeof o === 'string' ? o : o?.defaultValue ?? k,
  }),
}));

import MedicineSearchBox from '@/components/patient/MedicineSearchBox';
import { rememberSearch, getRecentSearches } from '@/lib/recentMedicineSearches';

const SUGGEST = {
  data: {
    suggestions: [
      { text: 'Paracetamol 500mg', kind: 'medicine', medicationId: 'm1' },
      { text: 'Paracetamol', kind: 'registry' },
    ],
  },
};

function Harness({ onSelect = jest.fn(), onSubmit = jest.fn() }: any) {
  const [v, setV] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(v);
      }}
    >
      <MedicineSearchBox value={v} onChange={setV} onSelect={onSelect} ariaLabel="Medicine name" />
      <button type="submit">Go</button>
    </form>
  );
}

const box = () => screen.getByRole('combobox');
const type = (v: string) => fireEvent.change(box(), { target: { value: v } });
const tick = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  window.localStorage.clear();
  mockGet.mockResolvedValue(SUGGEST);
});
afterEach(() => jest.useRealTimers());

describe('MedicineSearchBox', () => {
  test('debounces 250ms and sends only the query text', async () => {
    render(<Harness />);
    type('pa');
    type('par');
    await tick(249);
    expect(mockGet).not.toHaveBeenCalled();
    await tick(2);
    expect(mockGet).toHaveBeenCalledTimes(1);
    expect(mockGet.mock.calls[0][0]).toBe('/medications/suggest');
    expect(mockGet.mock.calls[0][1].params).toEqual({ q: 'par' });
  });

  test('does not request below 2 characters', async () => {
    render(<Harness />);
    type('p');
    await tick(500);
    expect(mockGet).not.toHaveBeenCalled();
  });

  test('a11y roles, count announcement, bold prefix and registry tag', async () => {
    render(<Harness />);
    type('para');
    await tick(300);
    expect(box()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(screen.getAllByRole('option')).toHaveLength(2);
    expect(screen.getByRole('status')).toHaveTextContent('2 suggestions');
    expect(screen.getAllByText('Para')[0].tagName).toBe('B');
    expect(screen.getAllByText('Not stocked nearby')).toHaveLength(1);
  });

  test('keyboard: arrows set activedescendant, Enter selects, Escape closes', async () => {
    const onSelect = jest.fn();
    render(<Harness onSelect={onSelect} />);
    type('para');
    await tick(300);
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    const opts = screen.getAllByRole('option');
    expect(box()).toHaveAttribute('aria-activedescendant', opts[0].id);
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    expect(box()).toHaveAttribute('aria-activedescendant', opts[1].id);
    fireEvent.keyDown(box(), { key: 'ArrowUp' });
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith('Paracetamol 500mg');
    expect(box()).toHaveValue('Paracetamol 500mg');
    expect(screen.queryByRole('option')).toBeNull();

    type('amox');
    await tick(300);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    fireEvent.keyDown(box(), { key: 'Escape' });
    expect(screen.queryByRole('option')).toBeNull();
    expect(box()).toHaveAttribute('aria-expanded', 'false');
  });

  test('selecting does not trigger another suggest request', async () => {
    render(<Harness />);
    type('para');
    await tick(300);
    expect(mockGet).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getAllByRole('option')[1]);
    await tick(500);
    expect(mockGet).toHaveBeenCalledTimes(1);
  });

  test('tap/click selects, fills the box and calls onSelect', async () => {
    const onSelect = jest.fn();
    render(<Harness onSelect={onSelect} />);
    type('para');
    await tick(300);
    fireEvent.click(screen.getAllByRole('option')[0]);
    expect(onSelect).toHaveBeenCalledWith('Paracetamol 500mg');
    expect(box()).toHaveValue('Paracetamol 500mg');
  });

  test('free text + Enter with nothing highlighted still submits the form', async () => {
    const onSubmit = jest.fn();
    const onSelect = jest.fn();
    render(<Harness onSubmit={onSubmit} onSelect={onSelect} />);
    type('para');
    await tick(300);
    fireEvent.keyDown(box(), { key: 'Enter' }); // no default prevented
    const form = box().closest('form')!;
    fireEvent.submit(form);
    expect(onSubmit).toHaveBeenCalledWith('para');
    expect(onSelect).not.toHaveBeenCalled();
    // the Enter keydown itself must not have been cancelled
    const ev = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    box().dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false);
  });

  test('a stale response is ignored', async () => {
    let resolveFirst!: (v: unknown) => void;
    mockGet
      .mockImplementationOnce(() => new Promise((r) => (resolveFirst = r)))
      .mockResolvedValueOnce({ data: { suggestions: [{ text: 'Ibuprofen', kind: 'medicine' }] } });
    render(<Harness />);
    type('par');
    await tick(260); // first request in flight
    type('ibu');
    await tick(260);
    expect(screen.getByText(/Ibuprofen|profen/)).toBeInTheDocument();
    await act(async () => {
      resolveFirst(SUGGEST);
    });
    expect(screen.queryByText(/Paracetamol/)).toBeNull();
    expect(screen.getAllByRole('option')).toHaveLength(1);
    // previous request was aborted
    expect(mockGet.mock.calls[0][1].signal.aborted).toBe(true);
  });

  test('shows loading hint then "No suggestions"', async () => {
    mockGet.mockResolvedValueOnce({ data: { suggestions: [] } });
    render(<Harness />);
    type('zzz');
    expect(screen.getAllByText('Loading suggestions…').length).toBeGreaterThan(0);
    await tick(300);
    expect(screen.getAllByText('No suggestions').length).toBeGreaterThan(0);
  });

  test('error falls back silently to a plain input', async () => {
    mockGet.mockRejectedValueOnce(new Error('429'));
    const onSubmit = jest.fn();
    render(<Harness onSubmit={onSubmit} />);
    type('para');
    await tick(300);
    expect(screen.queryByRole('option')).toBeNull();
    expect(screen.queryByText('No suggestions')).toBeNull();
    type('parac');
    expect(box()).toHaveValue('parac');
    fireEvent.submit(box().closest('form')!);
    expect(onSubmit).toHaveBeenCalledWith('parac');
  });

  test('clear button empties the box', async () => {
    render(<Harness />);
    type('para');
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(box()).toHaveValue('');
  });

  test('recent searches: shown on focus when empty, selectable, clearable, max 5', async () => {
    ['a1', 'b2', 'c3', 'd4', 'e5', 'f6'].forEach(rememberSearch);
    expect(getRecentSearches()).toEqual(['f6', 'e5', 'd4', 'c3', 'b2']);
    const onSelect = jest.fn();
    render(<Harness onSelect={onSelect} />);
    fireEvent.focus(box());
    expect(screen.getAllByRole('option')).toHaveLength(5);
    expect(mockGet).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('d4'));
    expect(onSelect).toHaveBeenCalledWith('d4');

    fireEvent.change(box(), { target: { value: '' } });
    fireEvent.focus(box());
    fireEvent.click(screen.getByRole('button', { name: 'Clear recent' }));
    expect(getRecentSearches()).toEqual([]);
    expect(screen.queryByRole('option')).toBeNull();
  });
});
