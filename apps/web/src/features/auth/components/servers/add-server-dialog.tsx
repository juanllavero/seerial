import { t } from 'i18next';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';

interface AddServerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (host: string, port: number) => Promise<boolean>;
}

function AddServerDialog({ open, onOpenChange, onAdd }: AddServerDialogProps) {
  const [host, setHost] = useState('');
  const [port, setPort] = useState('34200');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (!host.trim()) return;
    setIsLoading(true);
    setError('');

    const portNum = parseInt(port, 10);
    if (Number.isNaN(portNum) || portNum < 1 || portNum > 65535) {
      setError(t('invalidPort'));
      setIsLoading(false);
      return;
    }

    const ok = await onAdd(host.trim(), portNum);
    setIsLoading(false);

    if (ok) {
      setHost('');
      setPort('34200');
      setError('');
      onOpenChange(false);
    } else {
      setError(t('serverConnectionFailed'));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md border-white/10">
        <DialogHeader>
          <DialogTitle className="text-white">{t('addServer')}</DialogTitle>
        </DialogHeader>

        {/* Fields */}
        <div className="space-y-4">
          <div>
            <label htmlFor="host" className="mb-2 block text-sm font-medium text-white/70">
              {t('ipAddress')}
            </label>
            <Input
              id="host"
              type="text"
              value={host}
              onChange={(e) => setHost(e.target.value)}
              onKeyUp={(e) => e.key === 'Enter' && handleSubmit()}
              disabled={isLoading}
              placeholder="192.168.1.100"
              className="w-full rounded-md bg-black/40 px-4 py-3 text-white placeholder:text-white/30"
              autoFocus
            />
          </div>

          <div>
            <label htmlFor="port" className="mb-2 block text-sm font-medium text-white/70">
              {t('port')}
            </label>
            <Input
              id="port"
              type="number"
              value={port}
              onChange={(e) => setPort(e.target.value)}
              onKeyUp={(e) => e.key === 'Enter' && handleSubmit()}
              disabled={isLoading}
              placeholder="34200"
              className="w-full rounded-md bg-black/40 px-4 py-3 text-white placeholder:text-white/30"
            />
          </div>

          {error && <p className="animate-pulse text-sm font-medium text-red-400">{error}</p>}
        </div>

        <DialogFooter className="mt-6 flex gap-3 sm:gap-3">
          <Button
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
            variant="ghost"
            className="rounded-xl"
          >
            {t('cancelButton')}
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isLoading || !host.trim()}
            className="bg-app-color hover:bg-app-color/90 flex items-center gap-2 rounded-xl text-black"
          >
            {isLoading ? (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-black/30 border-t-black" />
            ) : (
              <>
                <Plus size={16} />
                {t('connect')}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default AddServerDialog;
