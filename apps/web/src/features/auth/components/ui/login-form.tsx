import { AlertCircle, ArrowLeft } from 'lucide-react';
import { useEffect, useEffectEvent } from 'react';
import { useTranslation } from 'react-i18next';
import LoginButton from './login-button';

export interface LoginFormField {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'password';
  /** For the password managers of the browser. */
  autoComplete?: 'username' | 'current-password' | 'new-password' | 'off';
  inputMode?: 'text' | 'numeric' | 'decimal';
  placeholder?: string;
  icon?: React.ReactNode;
}

interface LoginFormProps {
  header: React.ReactNode;
  fields: LoginFormField[];
  /** Between the fields and the buttons (e.g. a choice of the type of user). */
  extra?: React.ReactNode;
  submitLabel: string;
  canSubmit?: boolean;
  submitting?: boolean;
  error?: string;
  /** Changes with each error, so the same message shakes the fields again. */
  errorId?: number;
  onSubmit: () => void;
  /** Without it there is no way back (the first step). Escape does the same. */
  onBack?: () => void;
}

/** A real form: Enter sends it and the browser can fill in the saved passwords. */
function LoginForm({
  header,
  fields,
  extra,
  submitLabel,
  canSubmit = true,
  submitting = false,
  error,
  errorId,
  onSubmit,
  onBack,
}: LoginFormProps) {
  const { t } = useTranslation();

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === 'Escape' && onBack && !submitting) {
      event.preventDefault();
      onBack();
    }
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKeyDown(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  return (
    <form
      className="flex w-full max-w-md flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSubmit && !submitting) onSubmit();
      }}
    >
      {header}

      <div key={errorId} className={`flex flex-col gap-5 ${error ? 'login-shake' : ''}`}>
        {fields.map((field, index) => (
          <label key={field.id} className="flex flex-col gap-2">
            <div className="pl-1 text-xs font-medium tracking-wider text-white/55 uppercase">
              {field.label}
            </div>
            <div
              className={`flex h-14 items-center gap-3 rounded-2xl px-4 ring-2 transition-[background-color,box-shadow] duration-150 focus-within:bg-white/[0.14] focus-within:ring-white ${
                error
                  ? 'bg-red-500/10 ring-red-400/70'
                  : 'bg-white/[0.06] ring-white/10 hover:ring-white/25'
              } ${submitting ? 'opacity-50' : ''}`}
            >
              {field.icon && <div className="shrink-0 text-white/50">{field.icon}</div>}
              <input
                type={field.type ?? 'text'}
                name={field.id}
                value={field.value}
                disabled={submitting}
                // The first field, so the keyboard can be used right away
                // biome-ignore lint/a11y/noAutofocus: the only thing to do on this screen
                autoFocus={index === 0}
                autoComplete={field.autoComplete ?? 'off'}
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                inputMode={field.inputMode}
                placeholder={field.placeholder}
                onChange={(event) => field.onChange(event.target.value)}
                className="h-full min-w-0 flex-1 bg-transparent text-lg text-white caret-app-color outline-none placeholder:text-white/30"
              />
            </div>
          </label>
        ))}
      </div>

      {extra}

      <div className="min-h-6">
        {error && (
          <div className="flex items-center gap-2 text-sm font-medium text-red-300">
            <AlertCircle size={18} className="shrink-0" />
            <div>{error}</div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <LoginButton
          type="submit"
          variant="primary"
          label={submitLabel}
          disabled={!canSubmit}
          loading={submitting}
          className="min-w-40"
        />
        {onBack && (
          <LoginButton
            variant="ghost"
            label={t('loginBack')}
            icon={<ArrowLeft size={18} className="shrink-0" />}
            disabled={submitting}
            onClick={onBack}
          />
        )}
      </div>
    </form>
  );
}

export default LoginForm;
