import React from 'react';

const badgeVariants = {
  primary: 'border-transparent bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300',
  secondary: 'border-transparent bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-300',
  destructive: 'border-transparent bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300',
  success: 'border-transparent bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300',
  purple: 'border-transparent bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-300',
  warning: 'border-transparent bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300',
  outline: 'text-slate-900 dark:text-slate-50 border-slate-200 dark:border-slate-700',
};

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: keyof typeof badgeVariants;
}

const Badge = React.forwardRef<HTMLDivElement, BadgeProps>(
  ({ className, variant = 'primary', ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 ${badgeVariants[variant]} ${className || ''}`}
        {...props}
      />
    );
  }
);
Badge.displayName = 'Badge';

export { Badge };