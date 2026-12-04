import { cn } from '@/lib/cn';
import React from 'react';
import { UploadCloud, X } from 'lucide-react';
import { useToast } from '../../hooks/useToast.js';

interface FileUploadProps {
  onFilesSelected: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  maxSizeMB?: number;
  label?: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FileUpload({
  onFilesSelected,
  accept,
  multiple = false,
  maxSizeMB = 10,
  label,
}: FileUploadProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const [dragActive, setDragActive] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const maxBytes = maxSizeMB * 1024 * 1024;

  const processFiles = React.useCallback(
    (incoming: FileList | null) => {
      if (!incoming) return;
      const arr = Array.from(incoming);
      const valid: File[] = [];
      for (const file of arr) {
        if (file.size > maxBytes) {
          toast({
            type: 'error',
            message: `"${file.name}" exceeds the ${maxSizeMB} MB limit.`,
          });
        } else {
          valid.push(file);
        }
      }
      if (valid.length === 0) return;
      const updated = multiple ? [...files, ...valid] : valid.slice(0, 1);
      setFiles(updated);
      onFilesSelected(updated);
    },
    [files, maxBytes, maxSizeMB, multiple, onFilesSelected, toast]
  );

  function handleDragOver(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(true);
  }

  function handleDragLeave(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    processFiles(e.dataTransfer.files);
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    processFiles(e.target.files);
    // Reset so same file can be re-selected
    e.target.value = '';
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      inputRef.current?.click();
    }
  }

  function removeFile(index: number) {
    const updated = files.filter((_, i) => i !== index);
    setFiles(updated);
    onFilesSelected(updated);
  }

  const dropzoneCls = cn('group/dropzone relative flex flex-col items-center justify-center gap-2 py-8 px-6 border-2 border-dashed border-border-default rounded-lg bg-bg-subtle cursor-pointer transition-colors duration-150 ease-ui outline-none hover:border-primary hover:bg-primary-subtle focus-visible:border-primary focus-visible:bg-primary-subtle', dragActive && 'border-primary bg-primary-subtle');

  return (
    <div className="flex flex-col gap-3 w-full">
      {label && <p className="text-sm font-medium text-text-primary">{label}</p>}

      <div
        className={dropzoneCls}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        onKeyDown={handleKeyDown}
        role="button"
        tabIndex={0}
        aria-label="Upload files"
      >
        <input
          ref={inputRef}
          type="file"
          className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
          accept={accept}
          multiple={multiple}
          onChange={handleChange}
          tabIndex={-1}
          aria-hidden="true"
        />
        <span className={cn('flex text-text-tertiary group-hover/dropzone:text-primary', dragActive && 'text-primary')}>
          <UploadCloud size={28} />
        </span>
        <p className="text-sm font-medium text-text-primary">
          {dragActive ? 'Drop files here' : 'Click or drag files to upload'}
        </p>
        <p className="text-xs text-text-tertiary text-center">
          {accept ? `Accepted: ${accept} · ` : ''}Max {maxSizeMB} MB per file
        </p>
      </div>

      {files.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {files.map((file, idx) => (
            <div key={`${file.name}-${idx}`} className="inline-flex items-center gap-1 h-7 bg-bg-muted border border-border-default rounded-full text-xs text-text-secondary max-w-60 pr-2 pl-3">
              <span className="overflow-hidden text-ellipsis whitespace-nowrap font-medium">{file.name}</span>
              <span className="text-text-tertiary shrink-0">{formatBytes(file.size)}</span>
              <button
                type="button"
                className="flex items-center justify-center bg-transparent border-0 cursor-pointer text-text-tertiary p-0 rounded-full transition-colors duration-100 ease-ui shrink-0 hover:text-error"
                onClick={(e) => {
                  e.stopPropagation();
                  removeFile(idx);
                }}
                aria-label={`Remove ${file.name}`}
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
