import { ReactNode, useEffect } from 'react';

type ModalProps = {
  open: boolean;
  title?: string;
  children?: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
};

export default function Modal({ open, title, children, onClose, footer }: ModalProps) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    if (open) {
      window.addEventListener('keydown', onKey as any);
    }
    return () => window.removeEventListener('keydown', onKey as any);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Dialog'}
    >
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-md shadow-xl w-full max-w-md mx-auto p-6 animate-fade-in">
        {title && <h2 className="text-lg font-semibold mb-4">{title}</h2>}
        <div className="text-sm text-gray-700 mb-4">{children}</div>
        <div className="flex justify-end gap-3">{footer}</div>
      </div>
    </div>
  );
}