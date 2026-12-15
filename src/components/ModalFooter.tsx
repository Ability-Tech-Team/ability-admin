type Props = {
  onCancel: () => void;
  onConfirm: () => void;
  cancelLabel: string;
  confirmLabel: string;
  /** Shows a Delete button at the footer's start (edit forms). */
  onDelete?: () => void;
  deleteLabel?: string;
  /** Turns the confirm button off, e.g. while the form saves. */
  confirmDisabled?: boolean;
};

export default function ModalFooter({ onCancel, onConfirm, cancelLabel, confirmLabel, onDelete, deleteLabel, confirmDisabled = false }: Props) {
  return (
    <div className="flex items-center justify-end gap-2 border-t border-gray-100 px-6 py-4">
      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          className="me-auto rounded-lg bg-red-600 px-4 py-2 text-[11px] font-semibold text-white hover:bg-red-700 transition-colors"
        >
          {deleteLabel}
        </button>
      )}
      <button
        type="button"
        onClick={onCancel}
        className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-[11px] font-medium text-gray-700 hover:bg-gray-50 transition-colors"
      >
        {cancelLabel}
      </button>
      <button
        type="button"
        onClick={onConfirm}
        disabled={confirmDisabled}
        className="rounded-lg bg-blue-600 px-4 py-2 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
      >
        {confirmLabel}
      </button>
    </div>
  );
}
