import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { useEffect } from 'react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/components/ui/alert-dialog';
import LiquidGlass from './glass/liquid-glass';
import NavigationButton from './navigation/navigation-button';
import NavigationContainer from './navigation/navigation-container';

const PRIMARY_ACTION_FOCUS_KEY = 'app-alert-dialog-primary-action';

type DialogAction = {
  label: string;
  onPress?: () => void | Promise<void>;
  disabled?: boolean;
};

interface AppAlertDialogProps {
  open: boolean;
  title?: string;
  subtitle?: string;
  description?: string;
  primaryAction: DialogAction;
  secondaryAction?: DialogAction;
}

function DialogButton({ action, focusKey }: { action: DialogAction; focusKey?: string }) {
  return (
    <NavigationButton
      menuLook
      customKey={focusKey}
      onClick={() => void action.onPress?.()}
      disabled={action.disabled}
      className="min-h-[5.4dvh] flex-1 whitespace-normal rounded-[1.4dvh] bg-white/8 px-[2dvh] py-[1dvh]"
    >
      <div className="font-semibold text-[1.9dvh]">{action.label}</div>
    </NavigationButton>
  );
}

function AppAlertDialog({
  open,
  title,
  subtitle,
  description,
  primaryAction,
  secondaryAction,
}: AppAlertDialogProps) {
  useEffect(() => {
    if (!open) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setFocus(PRIMARY_ACTION_FOCUS_KEY);
    }, 30);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [open]);

  return (
    <AlertDialog open={open}>
      <AlertDialogContent>
        <LiquidGlass />
        <NavigationContainer
          className="flex flex-col gap-[2.6dvh]"
          isFocusBoundary={open}
          focusBoundaryDirections={['up', 'down', 'left', 'right']}
        >
          <AlertDialogHeader>
            {!!subtitle && (
              <div className="font-semibold text-[1.5dvh] text-white/70">{subtitle}</div>
            )}
            {!!title && <AlertDialogTitle>{title}</AlertDialogTitle>}
            {!!description && <AlertDialogDescription>{description}</AlertDialogDescription>}
          </AlertDialogHeader>

          <AlertDialogFooter>
            {!!secondaryAction && <DialogButton action={secondaryAction} />}
            <DialogButton action={primaryAction} focusKey={PRIMARY_ACTION_FOCUS_KEY} />
          </AlertDialogFooter>
        </NavigationContainer>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export type { AppAlertDialogProps, DialogAction };
export default AppAlertDialog;
