// Loading, empty, error and saving-issue messages. Facts and one action, no mood.

import { Button } from './components/button';
import { copy } from './copy';

type NoticeKind = 'loading' | 'empty' | 'error' | 'saving';

interface NoticeProps {
  kind: NoticeKind;
  /** Title override for empty and error notices. */
  title?: string;
  /** Saving-issue count or an error detail. */
  detail?: string;
  onRetry?: () => void;
}

export function Notice({ kind, title, detail, onRetry }: NoticeProps) {
  if (kind === 'loading') {
    return <p className="text-sm text-muted-foreground" role="status">{copy.loading}</p>;
  }
  if (kind === 'empty') {
    return (
      <div className="flex flex-col gap-1 text-sm leading-relaxed">
        <p>{title ?? copy.emptyToday}</p>
        <p className="text-sm text-muted-foreground">{copy.emptyHint}</p>
      </div>
    );
  }
  if (kind === 'error') {
    return (
      <div className="flex flex-col gap-2.5 rounded-md border bg-card p-3.5 text-sm leading-relaxed" role="alert">
        <p>{title ?? copy.errorTitle}</p>
        <p className="text-sm text-muted-foreground">{detail ?? copy.errorHint}</p>
        {onRetry ? <Button variant="accent" className="self-start" onClick={onRetry}>{copy.retry}</Button> : null}
      </div>
    );
  }
  return (
    <p className="flex items-start gap-2.5 rounded-md border bg-card px-3 py-2.5 text-sm leading-snug" role="status">
      <span className="mt-1.5 size-2 flex-none rounded-full bg-destructive" aria-hidden="true" />
      <span>{detail}</span>
    </p>
  );
}
