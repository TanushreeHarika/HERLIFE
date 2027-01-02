import { InputHTMLAttributes, forwardRef, ReactNode, useId } from 'react';

interface GlassInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  wrapperClassName?: string;
}

export const GlassInput = forwardRef<HTMLInputElement, GlassInputProps>(
  ({ id, label, error, hint, leftIcon, rightIcon, wrapperClassName = '', className = '', ...props }, ref) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const errorId = `${inputId}-error`;
    const hintId = `${inputId}-hint`;
    const describedBy = [
      props['aria-describedby'],
      error ? errorId : undefined,
      !error && hint ? hintId : undefined,
    ].filter(Boolean).join(' ') || undefined;

    return (
      <div className={`flex flex-col gap-1.5 ${wrapperClassName}`}>
        {label && (
          <label htmlFor={inputId} className="text-sm font-semibold text-dark-peony font-body">
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {leftIcon && (
            <span className="absolute left-3.5 text-muted-mauve pointer-events-none">{leftIcon}</span>
          )}
          <input
            ref={ref}
            {...props}
            id={inputId}
            aria-invalid={error ? true : props['aria-invalid']}
            aria-describedby={describedBy}
            className={`
              glass-input w-full min-h-12 px-4 py-3
              text-dark-peony placeholder-soft-pink-rose/70
              font-body text-sm
              focus:outline-none focus:ring-2 focus:ring-peony-red/40 focus:border-peony-red/60
              transition-all duration-200 hover:border-vivid-peony/60
              ${leftIcon ? 'pl-10' : ''}
              ${rightIcon ? 'pr-10' : ''}
              ${error ? 'border-emergency focus:ring-emergency/30' : ''}
              ${className}
            `}
          />
          {rightIcon && (
            <span className="absolute right-3.5 text-muted-mauve pointer-events-none">{rightIcon}</span>
          )}
        </div>
        {error && <p id={errorId} className="text-xs text-emergency font-body" role="alert">{error}</p>}
        {hint && !error && <p id={hintId} className="text-xs leading-relaxed text-rose-berry font-body">{hint}</p>}
      </div>
    );
  }
);

GlassInput.displayName = 'GlassInput';
