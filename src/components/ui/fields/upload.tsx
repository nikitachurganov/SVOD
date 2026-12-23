import { InputGroupButton } from '@/components/ui/input-group';
import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { CloudUpload, X } from 'lucide-react';

interface FileProps {
  accept?: string;
  disabled?: boolean;
  children: ReactNode;
  style?: CSSProperties;
  files?: File[];
  onFiles?: (files: File[]) => void;
  onRemove?: (index: number) => void;
  onPick?: (file: File) => void;
}

export function FileInput({ accept, disabled, children, style, files, onFiles, onPick, onRemove }: FileProps) {
  const ref = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const pick = (list: FileList | null) => {
    if (!list?.length || disabled) return;
    if (onPick) onPick(list[0]);
    else onFiles?.(Array.from(list));
  };
  return <>
    <input type="file" ref={ref} hidden disabled={disabled} multiple={!onPick} accept={accept}
      onChange={event => { pick(event.target.files); event.target.value = ''; }} />
    {onPick ? <span onClick={() => ref.current?.click()}>{children}</span> : (
      <div className="sv-upload" style={style}>
        <button type="button" disabled={disabled} data-over={over}
          onClick={() => ref.current?.click()}
          onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
          onDrop={e => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files); }}>
          <CloudUpload aria-hidden />
          {children}
        </button>
        {files?.map((file, i) => <div key={i} className="sv-file">
          <span>{file.name}</span>
          <InputGroupButton disabled={disabled} aria-label={'Удалить ' + file.name}
            onClick={() => onRemove?.(i)}><X /></InputGroupButton>
        </div>)}
      </div>
    )}
  </>;
}

