import { X } from "lucide-react";
import type { ToastState } from "../state/useCareerStore.ts";

interface ToastProps {
  toast: ToastState | null;
  canUndo: boolean;
  onUndo: () => void;
  onDismiss: () => void;
}

export function Toast({ toast, canUndo, onUndo, onDismiss }: ToastProps) {
  if (!toast) return null;

  return (
    <div className="toast-container" role="status" aria-live="polite">
      <div className="toast-pill">
        <span>{toast.message}</span>
        {toast.canUndo && canUndo ? (
          <button type="button" className="toast-undo-btn" onClick={onUndo}>
            撤销
          </button>
        ) : null}
        <button
          type="button"
          className="toast-close-btn"
          onClick={onDismiss}
          aria-label="关闭提示"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
