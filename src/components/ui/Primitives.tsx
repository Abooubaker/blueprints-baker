import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/src/lib/utils';

export const buttonVariants = cva(
  'inline-flex items-center justify-center rounded-md whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer active:scale-[0.97] disabled:opacity-45 disabled:cursor-not-allowed font-medium',
  {
    variants: {
      variant: {
        primary:
          'bg-[#FFCF94] text-[#18070e] hover:brightness-105 border border-[#FFCF94]',
        secondary:
          'bg-surface text-white border border-white/12 hover:border-[#FFCF94]/50 hover:bg-elevated',
        ghost:
          'bg-transparent text-muted hover:text-white hover:bg-white/[0.04] border border-transparent',
        navCta:
          'text-white bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 backdrop-blur-md rounded-lg uppercase text-xs tracking-widest',
      },
      size: {
        sm: 'h-8 px-3.5 text-xs gap-1.5',
        md: 'h-10 px-5 text-[13px] gap-2',
        lg: 'h-11 px-6 text-xs gap-2',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export function Button({
  variant,
  size,
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>) {
  return (
    <button className={cn(buttonVariants({ variant, size }), className)} {...props}>
      {children}
    </button>
  );
}

export function Panel({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn('rounded-lg border border-white/[0.08] bg-surface', className)}>
      {children}
    </div>
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'w-full rounded-md border border-white/12 bg-canvas px-3.5 py-2 text-sm text-white placeholder:text-faint focus:border-[#FFCF94] focus:outline-none transition-colors',
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'w-full rounded-md border border-white/12 bg-canvas px-3.5 py-3 text-sm text-white placeholder:text-faint focus:border-[#FFCF94] focus:outline-none transition-colors',
        className,
      )}
      {...props}
    />
  );
}

export function ProgressBar({ value }: { value: number }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className="h-1 w-full rounded-full bg-white/[0.08] overflow-hidden">
      <div
        className="h-full bg-[#FFCF94] transition-all duration-300"
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
