import { ReactNode } from 'react';

export function InsetInputGroup({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <fieldset className={`ios-inset-group ${className}`}><div className="ios-inset-group-surface">{children}</div></fieldset>;
}
