import * as React from 'react';
import { cn } from './cn';

export function Table({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className="w-full overflow-x-auto">
      <table className={cn('ev-table w-full border-collapse text-sm', className)}>{children}</table>
    </div>
  );
}

export function Th({
  className,
  children,
  ...rest
}: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      scope="col"
      className={cn(
        'border-b border-rule px-3 py-2.5 text-left text-[14px] font-semibold uppercase tracking-[0.06em] text-muted',
        className,
      )}
      {...rest}
    >
      {children}
    </th>
  );
}

export function Tr({ className, children, ...rest }: React.HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr className={cn('border-b border-rule last:border-b-0 transition-colors duration-[120ms] hover:bg-wash/60', className)} {...rest}>
      {children}
    </tr>
  );
}

export function Td({
  className,
  children,
  ...rest
}: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td className={cn('px-3 py-2.5 align-middle', className)} {...rest}>
      {children}
    </td>
  );
}
