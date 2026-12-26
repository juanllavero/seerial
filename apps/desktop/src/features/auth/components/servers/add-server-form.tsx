import { Hash, Network, Server } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import KeyboardForm from '../tv/keyboard-form';
import { useLoginBack } from '../tv/use-login-back';

const DEFAULT_PORT = '34200';

interface AddServerFormProps {
  /** Resolves to whether the server answered. */
  onAdd: (host: string, port: number) => Promise<boolean>;
  onClose: () => void;
}

/** A server the network search does not find, by its address. */
function AddServerForm({ onAdd, onClose }: AddServerFormProps) {
  const { t } = useTranslation();
  const [host, setHost] = useState('');
  const [port, setPort] = useState(DEFAULT_PORT);
  const [error, setError] = useState('');
  const [errorId, setErrorId] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useLoginBack(submitting ? undefined : onClose);

  const fail = (message: string) => {
    setError(message);
    setErrorId((id) => id + 1);
  };

  const submit = async () => {
    const portNumber = Number.parseInt(port, 10);
    if (Number.isNaN(portNumber) || portNumber < 1 || portNumber > 65535) {
      fail(t('loginInvalidPort'));
      return;
    }
    setError('');
    setSubmitting(true);
    const ok = await onAdd(host.trim(), portNumber).catch(() => false);
    setSubmitting(false);
    if (ok) onClose();
    else fail(t('loginCannotConnect'));
  };

  return (
    <KeyboardForm
      id="login-add-server"
      header={
        <div className="flex flex-col gap-[2dvh]">
          <div className="flex size-[10dvh] items-center justify-center rounded-[2.6dvh] bg-linear-to-br from-app-color/40 to-sky-600/30 text-app-color">
            <Server size="4.6dvh" />
          </div>
          <div>
            <div className="text-[4.6dvh] leading-tight font-bold tracking-tight text-white">
              {t('loginAddServerTitle')}
            </div>
            <div className="mt-[1dvh] text-[2dvh] text-white/55">{t('loginAddServerSubtitle')}</div>
          </div>
        </div>
      }
      fields={[
        {
          id: 'host',
          label: t('loginServerAddress'),
          value: host,
          onChange: (value) => setHost(value.replace(/\s/g, '')),
          placeholder: '192.168.1.100',
          inputMode: 'decimal',
          icon: <Network size="2.6dvh" />,
        },
        {
          id: 'port',
          label: t('loginServerPort'),
          value: port,
          onChange: (value) => setPort(value.replace(/\D/g, '').slice(0, 5)),
          placeholder: DEFAULT_PORT,
          inputMode: 'numeric',
          icon: <Hash size="2.6dvh" />,
        },
      ]}
      submitLabel={t('loginConnect')}
      canSubmit={!!host.trim()}
      submitting={submitting}
      error={error}
      errorId={errorId}
      onSubmit={() => void submit()}
      onBack={onClose}
    />
  );
}

export default AddServerForm;
