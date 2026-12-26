import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { useEffect, useEffectEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import OnScreenKeyboard, { getKeyboardFocusKey } from './on-screen-keyboard';
import TvButton from './tv-button';
import TvTextField from './tv-text-field';
import { useInitialFocus } from './use-initial-focus';

export interface KeyboardFormField {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'password';
  inputMode?: 'text' | 'numeric' | 'decimal';
  placeholder?: string;
  icon?: React.ReactNode;
}

interface KeyboardFormProps {
  /** Prefix of the focus keys of the form. */
  id: string;
  /** What the form is for: title, avatar... Above the fields. */
  header: React.ReactNode;
  fields: KeyboardFormField[];
  /** Between the fields and the buttons (e.g. a choice of the type of user). */
  extra?: React.ReactNode;
  submitLabel: string;
  canSubmit?: boolean;
  submitting?: boolean;
  error?: string;
  /** Changes with each error, so the same message shakes the fields again. */
  errorId?: number;
  onSubmit: () => void;
  onBack: () => void;
}

const fieldFocusKey = (form: string, field: string) => `${form}-field-${field}`;
const submitFocusKey = (form: string) => `${form}-submit`;

/**
 * The fields on the left and an on-screen keyboard on the right, which writes into the field last
 * focused. A physical keyboard types into it too, also while the focus is on the on-screen one.
 */
function KeyboardForm({
  id,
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
}: KeyboardFormProps) {
  const { t } = useTranslation();
  const [activeId, setActiveId] = useState(fields[0]?.id);
  const active = fields.find((field) => field.id === activeId) ?? fields[0];

  useInitialFocus(fields[0] ? fieldFocusKey(id, fields[0].id) : submitFocusKey(id));

  const submit = () => {
    if (canSubmit && !submitting) onSubmit();
  };

  const handleFieldEnter = (index: number) => {
    const next = fields[index + 1];
    if (next) setFocus(fieldFocusKey(id, next.id));
    else submit();
  };

  // Typing on a physical keyboard while the focus is on the on-screen one (or on a button)
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (!active || submitting) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    if (event.key.length === 1) {
      event.preventDefault();
      active.onChange(active.value + event.key);
    } else if (event.key === 'Backspace' && active.value) {
      // With something written, Backspace deletes it instead of going back
      event.preventDefault();
      event.stopPropagation();
      active.onChange(active.value.slice(0, -1));
    }
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKeyDown(event);
    window.addEventListener('keydown', listener, true);
    return () => window.removeEventListener('keydown', listener, true);
  }, []);

  return (
    <div className="flex w-full items-center justify-center gap-[6dvw]">
      <div className="flex w-[34dvw] max-w-[70dvh] shrink-0 flex-col gap-[3dvh]">
        {header}

        <div
          // A new key restarts the animation for each error
          key={errorId}
          className={`flex flex-col gap-[2.4dvh] ${error ? 'login-shake' : ''}`}
        >
          {fields.map((field, index) => (
            <TvTextField
              key={field.id}
              focusKey={fieldFocusKey(id, field.id)}
              label={field.label}
              value={field.value}
              type={field.type}
              inputMode={field.inputMode}
              placeholder={field.placeholder}
              icon={field.icon}
              active={field.id === active?.id}
              invalid={!!error}
              disabled={submitting}
              onActivate={() => setActiveId(field.id)}
              onChange={field.onChange}
              onEnter={() => handleFieldEnter(index)}
            />
          ))}
        </div>

        {extra}

        <div className="min-h-[3.2dvh]">
          {error && (
            <div className="flex items-center gap-[1dvh] text-[1.9dvh] font-medium text-red-300">
              <AlertCircle size="2.2dvh" className="shrink-0" />
              <div>{error}</div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-[1.6dvh]">
          <TvButton
            focusKey={submitFocusKey(id)}
            variant="primary"
            label={submitLabel}
            disabled={!canSubmit}
            loading={submitting}
            className="min-w-[22dvh]"
            onPress={submit}
          />
          <TvButton
            focusKey={`${id}-back`}
            variant="ghost"
            label={t('loginBack')}
            icon={<ArrowLeft size="2.4dvh" className="shrink-0" />}
            onPress={onBack}
          />
        </div>
      </div>

      <OnScreenKeyboard
        id={id}
        onCharacter={(character) => active?.onChange(active.value + character)}
        onDelete={() => active?.onChange(active.value.slice(0, -1))}
        onDone={() => {
          // From the last field, done is the action of the form; otherwise the next field
          const index = fields.findIndex((field) => field.id === active?.id);
          if (index >= 0 && index < fields.length - 1)
            setFocus(fieldFocusKey(id, fields[index + 1].id));
          else setFocus(submitFocusKey(id));
        }}
      />
    </div>
  );
}

export { getKeyboardFocusKey };
export default KeyboardForm;
