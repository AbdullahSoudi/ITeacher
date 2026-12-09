import { useDialogFocus } from '../../hooks/useDialogFocus.js';
import { useState, useEffect, useRef, useId } from 'react';

export default function CredentialsModal({
    isOpen,
    student,
    password,
    onClose,
    isPasswordReset = false,
}) {
    const [copiedField, setCopiedField] = useState(null);

    const [copyError, setCopyError] = useState(null);
    const timer = useRef(null);
    const dialogRef = useDialogFocus(isOpen, onClose);
    const titleId = useId();
    useEffect(() => {
        setCopiedField(null);
        setCopyError(null);
        return () => clearTimeout(timer.current);
    }, [isOpen]);

    if (!isOpen) return null;

    const handleCopy = async (text, field) => {
        clearTimeout(timer.current);
        setCopiedField(null);
        setCopyError(null);
        try {
            await navigator.clipboard.writeText(text);
            setCopiedField(field);
            timer.current = setTimeout(() => setCopiedField(null), 2000);
        } catch {
            setCopyError('تعذر النسخ. يمكنك تحديد النص ونسخه يدوياً.');
        }
    };

    return (
        <div className="fixed inset-0 z-40 flex items-center justify-center">
            {/* Overlay */}
            <div
                className="absolute inset-0 bg-black/30"
                onClick={onClose}
            />

            {/* Modal */}
            <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className="relative bg-white rounded-xl shadow-lg p-6 max-w-sm w-full mx-4 max-h-[90dvh] overflow-y-auto">
                <div className="text-center mb-6">
                    <h2 id={titleId} className="text-2xl font-bold text-gray-900 mb-2">
                        {isPasswordReset ? 'كلمة مرور جديدة' : 'بيانات الدخول'}
                    </h2>
                    <p className="text-sm text-amber-600 flex items-center justify-center gap-1">
                        <span>⚠️</span>
                        <span>مرة واحدة فقط</span>
                    </p>
                </div>

                <div className="space-y-4 mb-8">
                    {!isPasswordReset && (
                        <div>
                            <label htmlFor={titleId + '-code'} className="block text-xs font-medium text-gray-600 mb-2">
                                كود الطالب (Student Code)
                            </label>
                            <div className="flex items-center gap-2">
                                <input
                                    type="text"
                                    id={titleId + '-code'}
                                    dir="ltr"
                                    readOnly
                                    value={student?.student_code || ''}
                                    className="flex-1 min-w-0 px-4 py-3 rounded-lg border border-gray-200 bg-gray-50 text-sm font-mono text-gray-700"
                                />
                                <button
                                    aria-label="نسخ كود الطالب"
                                    onClick={() => handleCopy(student?.student_code || '', 'code')}
                                    className="px-3 py-3 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100
                                        transition-colors text-sm font-medium"
                                >
                                    {copiedField === 'code' ? '✓ نسخ' : 'نسخ'}
                                </button>
                            </div>
                        </div>
                    )}

                    <div>
                        <label htmlFor={titleId + '-password'} className="block text-xs font-medium text-gray-600 mb-2">
                            كلمة المرور (Password)
                        </label>
                        <div className="flex items-center gap-2">
                            <input
                                type="text"
                                id={titleId + '-password'}
                                dir="ltr"
                                readOnly
                                value={password || ''}
                                className="flex-1 min-w-0 px-4 py-3 rounded-lg border border-gray-200 bg-gray-50 text-sm font-mono text-gray-700"
                            />
                            <button
                                aria-label="نسخ كلمة المرور"
                                onClick={() => handleCopy(password || '', 'password')}
                                className="px-3 py-3 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100
                                    transition-colors text-sm font-medium"
                            >
                                {copiedField === 'password' ? '✓ نسخ' : 'نسخ'}
                            </button>
                        </div>
                    </div>
                </div>

                {copyError && <p role="alert" className="mb-4 text-red-700 text-sm">{copyError}</p>}
                <p role="status" className="sr-only">{copiedField === 'code' ? 'تم نسخ كود الطالب' : copiedField === 'password' ? 'تم نسخ كلمة المرور' : ''}</p>
                <div className="p-4 rounded-lg bg-red-50 border border-red-200 mb-6">
                    <p className="text-xs text-red-800 text-center">
                        احفظ هذه البيانات في مكان آمن. لن تظهر مجددًا.
                    </p>
                </div>

                <button
                    onClick={onClose}
                    className="w-full px-4 py-3 rounded-lg bg-indigo-600 text-white text-sm font-medium
                        hover:bg-indigo-700 transition-colors"
                >
                    فهمت
                </button>
            </div>
        </div>
    );
}
