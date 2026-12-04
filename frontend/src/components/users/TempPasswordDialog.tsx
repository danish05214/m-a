import { Check, Copy, KeyRound, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../ui/Button';
import { Overlay } from '../ui/Overlay';

interface Props {
  name: string;
  username: string;
  password: string;
  /** "created" after Add user, "reset" after Reset password. */
  reason: 'created' | 'reset';
  open: boolean;
  onClose: () => void;
  onExited: () => void;
}

/** Shows a one-time temporary password. It is not stored anywhere in the browser. */
export function TempPasswordDialog({ name, username, password, reason, open, onClose, onExited }: Props) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked — the password is still visible to copy by hand */
    }
  };

  return (
    <Overlay
      title={reason === 'created' ? 'User created' : 'Password reset'}
      description={`Temporary password for ${name}`}
      open={open}
      onClose={onClose}
      onExited={onExited}
      footer={<Button onClick={onClose}>Done</Button>}
    >
      <div className="space-y-4">
        <dl className="grid grid-cols-[110px_1fr] gap-y-2 text-sm">
          <dt className="text-slate-500">User name</dt>
          <dd className="font-mono font-medium text-slate-900">{username}</dd>
          <dt className="self-center text-slate-500">Password</dt>
          <dd className="flex items-center gap-2">
            <code className="flex-1 rounded-lg bg-brand-50 px-3 py-2 font-mono text-base font-semibold tracking-wide text-brand-900 ring-1 ring-brand-100 select-all">
              {password}
            </code>
            <Button variant="secondary" onClick={copy} aria-label="Copy password">
              {copied ? <><Check /> Copied</> : <><Copy /> Copy</>}
            </Button>
          </dd>
        </dl>
        <p className="flex gap-2.5 rounded-xl bg-amber-50 px-3.5 py-3 text-sm text-amber-800 ring-1 ring-amber-200/70">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          This password is shown only once. Share it with {name.split(' ')[0]} through a secure channel — not in a shared chat or email thread.
        </p>
        <p className="flex items-center gap-2 text-xs text-slate-500">
          <KeyRound className="size-3.5" /> Any previous password for this account no longer works.
        </p>
      </div>
    </Overlay>
  );
}
