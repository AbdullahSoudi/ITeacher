import { isDemoMode } from '../../utils/demo.js';
import { useDialogFocus } from '../../hooks/useDialogFocus.js';
import { useId } from 'react';

export default function ConfirmDialog({
    isOpen,
    title,
    message,
    confirmText = 'تأكيد',
    cancelText = 'إلغاء',
    isDangerous = false,
    isLoading = false,
    onConfirm,
    onCancel,
}) {
    const titleId = useId();
    const messageId = useId();
    const dialogRef = useDialogFocus(isOpen, onCancel, isLoading);
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center">
            {/* Overlay */}
            <div
                className="absolute inset-0 bg-black/30"
                onClick={isLoading ? undefined : onCancel}
            />

            {/* Dialog */}
            <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={messageId} className="relative bg-white rounded-xl shadow-lg p-6 max-w-sm mx-4">
                <h2 id={titleId} className="text-lg font-bold text-gray-900 mb-2">{title}</h2>
                {isDemoMode() && <p className="mb-3 rounded-lg bg-indigo-50 p-3 text-sm text-indigo-800">التأكيد معطّل في نسخة العرض.</p>}
                <p id={messageId} className="text-sm text-gray-600 mb-6">{message}</p>

                <div className="flex gap-3 justify-end">
                    <button
                        onClick={onCancel}
                        disabled={isLoading}
                        className="px-4 py-2 rounded-lg border border-gray-200 text-gray-700 text-sm font-medium
                            hover:bg-gray-50 disabled:opacity-50 transition-colors"
                    >
                        {cancelText}
                    </button>
                    <button
                        onClick={onConfirm}
                        disabled={isLoading || isDemoMode()}
                        className={`px-4 py-2 rounded-lg text-white text-sm font-medium transition-colors disabled:opacity-50
                            ${isDangerous
                                ? 'bg-red-500 hover:bg-red-600'
                                : 'bg-indigo-600 hover:bg-indigo-700'
                            }`}
                    >
                        {isLoading ? 'جاري...' : confirmText}
                    </button>
                </div>
            </div>
        </div>
    );
}
