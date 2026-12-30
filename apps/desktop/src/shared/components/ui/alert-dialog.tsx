import * as AlertDialogPrimitive from '@radix-ui/react-alert-dialog';
import type * as React from 'react';

import { cn } from '../../utils/tailwind';
import { buttonVariants } from './button';

const AlertDialog = AlertDialogPrimitive.Root;

const AlertDialogTrigger = AlertDialogPrimitive.Trigger;

const AlertDialogPortal = AlertDialogPrimitive.Portal;

function AlertDialogOverlay(
  props: React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Overlay>,
) {
  const { className, ...rest } = props;
  return (
    <AlertDialogPrimitive.Overlay
      className={cn(
        'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/40',
        className,
      )}
      {...rest}
    />
  );
}

function AlertDialogContent(
  props: React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Content>,
) {
  const { className, ...rest } = props;
  return (
    <AlertDialogPortal>
      <AlertDialogOverlay />
      <AlertDialogPrimitive.Content
        className={cn(
          'liquid-glass data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 fixed top-1/2 left-1/2 z-50 w-[min(56dvh,90vw)] -translate-x-1/2 -translate-y-1/2 rounded-[2.6dvh] p-[2.6dvh] duration-200',
          className,
        )}
        {...rest}
      />
    </AlertDialogPortal>
  );
}

function AlertDialogHeader(props: React.HTMLAttributes<HTMLDivElement>) {
  const { className, ...rest } = props;
  return <div className={cn('flex flex-col gap-[0.8dvh]', className)} {...rest} />;
}

function AlertDialogFooter(props: React.HTMLAttributes<HTMLDivElement>) {
  const { className, ...rest } = props;
  return <div className={cn('flex gap-[1dvh]', className)} {...rest} />;
}

function AlertDialogTitle(
  props: React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Title>,
) {
  const { className, ...rest } = props;
  return (
    <AlertDialogPrimitive.Title
      className={cn('font-bold text-[2.4dvh] text-white leading-tight', className)}
      {...rest}
    />
  );
}

function AlertDialogDescription(
  props: React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Description>,
) {
  const { className, ...rest } = props;
  return (
    <AlertDialogPrimitive.Description
      className={cn('text-[1.8dvh] text-white/75 leading-normal', className)}
      {...rest}
    />
  );
}

function AlertDialogAction(
  props: React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Action>,
) {
  const { className, ...rest } = props;
  return <AlertDialogPrimitive.Action className={cn(buttonVariants(), className)} {...rest} />;
}

function AlertDialogCancel(
  props: React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Cancel>,
) {
  const { className, ...rest } = props;
  return (
    <AlertDialogPrimitive.Cancel
      className={cn(buttonVariants({ variant: 'outline' }), 'mt-2 sm:mt-0', className)}
      {...rest}
    />
  );
}

export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
};
