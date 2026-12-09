import { isDemoMode } from '../../utils/demo.js';
import { useDialogFocus } from '../../hooks/useDialogFocus.js';
import { useFormFeedback } from '../../hooks/useFormFeedback.js';
import { useState, useEffect, useId } from 'react';
import FormFeedback from '../ui/FormFeedback.jsx';

export default function StudentForm({
    isOpen,
    student = null,
    isLoading = false,
    onSubmit,
    onCancel,
}) {
    const [formData, setFormData] = useState({
        name: '',
        phone: '',
        is_active: true,
    });
    const { formRef, errors, feedback, resetFeedback, clearFieldError, reportValidation, reportFailure } = useFormFeedback(isLoading);

    useEffect(() => {
        if (student) {
            setFormData({
                name: student.name || '',
                phone: student.phone || '',
                is_active: student.is_active ?? true,
            });
        } else {
            setFormData({
                name: '',
                phone: '',
                is_active: true,
            });
        }
        resetFeedback();
    }, [student, isOpen, resetFeedback]);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value,
        }));
        clearFieldError(name);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isLoading || isDemoMode()) return;
        resetFeedback();
        const newErrors = {};

        if (!formData.name.trim()) {
            newErrors.name = 'الاسم مطلوب';
        }

        if (!formData.phone.trim()) {
            newErrors.phone = 'الهاتف مطلوب';
        }

        if (Object.keys(newErrors).length > 0) {
            reportValidation(newErrors);
            return;
        }

        try {
            await onSubmit(formData);
        } catch (error) {
            reportFailure(error);
        }
    };

    const dialogRef = useDialogFocus(isOpen, onCancel, isLoading);
    const titleId = useId();
    if (!isOpen) return null;

    const isEditMode = !!student;

    return (
        <div className="fixed inset-0 z-40 flex items-center justify-center">
            {/* Overlay */}
            <div
                className="absolute inset-0 bg-black/30"
                onClick={isLoading ? undefined : onCancel}
            />

            {/* Form */}
            <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className="relative bg-white rounded-xl shadow-lg p-6 w-full max-w-sm mx-4 max-h-[90dvh] overflow-y-auto">
                <h2 id={titleId} className="text-2xl font-bold text-gray-900 mb-6">
                    {isEditMode ? 'تعديل طالب' : 'إضافة طالب جديد'}
                </h2>

                <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-4">
                    {isDemoMode() && <p className="rounded-lg bg-indigo-50 p-3 text-sm text-indigo-800">يمكنك تجربة النموذج؛ الحفظ معطّل في نسخة العرض.</p>}
                    <FormFeedback message={feedback} isLoading={isLoading} />
                    <div>
                        <label htmlFor={titleId + '-name'} className="block text-sm font-medium text-gray-700 mb-1.5">
                            الاسم
                        </label>
                        <input
                            type="text"
                            id={titleId + '-name'} name="name"
                            required
                            aria-invalid={!!errors.name}
                            aria-describedby={errors.name ? titleId + '-name-error' : undefined}
                            value={formData.name}
                            onChange={handleChange}
                            placeholder="أدخل اسم الطالب"
                            disabled={isLoading}
                            className="w-full px-4 py-3 rounded-lg border border-gray-200 text-sm
                                focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400
                                disabled:bg-gray-50 disabled:opacity-50 transition-all"
                        />
                        {errors.name && (
                            <p id={titleId + '-name-error'} className="text-xs text-red-600 mt-1">{errors.name}</p>
                        )}
                    </div>

                    <div>
                        <label htmlFor={titleId + '-phone'} className="block text-sm font-medium text-gray-700 mb-1.5">
                            رقم الهاتف
                        </label>
                        <input
                            type="tel"
                            id={titleId + '-phone'} name="phone"
                            dir="ltr"
                            required
                            aria-invalid={!!errors.phone}
                            aria-describedby={errors.phone ? titleId + '-phone-error' : undefined}
                            value={formData.phone}
                            onChange={handleChange}
                            placeholder="مثال: 966501234567"
                            disabled={isLoading}
                            className="w-full px-4 py-3 rounded-lg border border-gray-200 text-sm
                                focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400
                                disabled:bg-gray-50 disabled:opacity-50 transition-all"
                        />
                        {errors.phone && (
                            <p id={titleId + '-phone-error'} className="text-xs text-red-600 mt-1">{errors.phone}</p>
                        )}
                    </div>

                    {isEditMode && (
                        <div className="flex items-center gap-3 p-4 rounded-lg bg-gray-50 border border-gray-200">
                            <input
                                type="checkbox"
                                id={titleId + '-active'}
                                name="is_active"
                                aria-invalid={!!errors.is_active}
                                aria-describedby={errors.is_active ? titleId + '-active-error' : undefined}
                                checked={formData.is_active}
                                onChange={handleChange}
                                disabled={isLoading}
                                className="cursor-pointer"
                            />
                            <label htmlFor={titleId + '-active'} className="text-sm font-medium text-gray-700 cursor-pointer flex-1">
                                الطالب نشط
                            </label>
                        </div>
                    )}
                    {errors.is_active && <p id={titleId + '-active-error'} className="text-xs text-red-600">{errors.is_active}</p>}

                    <div className="flex gap-3 pt-4">
                        <button
                            type="button"
                            onClick={onCancel}
                            disabled={isLoading}
                            className="flex-1 px-4 py-3 rounded-lg border border-gray-200 text-gray-700 text-sm font-medium
                                hover:bg-gray-50 disabled:opacity-50 transition-colors"
                        >
                            إلغاء
                        </button>
                        <button
                            type="submit"
                            disabled={isLoading || isDemoMode()}
                            className="flex-1 px-4 py-3 rounded-lg bg-indigo-600 text-white text-sm font-medium
                                hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                        >
                            {isLoading ? 'جاري...' : isEditMode ? 'حفظ التعديلات' : 'إضافة الطالب'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
