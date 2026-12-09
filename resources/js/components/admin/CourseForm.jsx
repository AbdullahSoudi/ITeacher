import { isDemoMode } from '../../utils/demo.js';
import { useDialogFocus } from '../../hooks/useDialogFocus.js';
import { useFormFeedback } from '../../hooks/useFormFeedback.js';
import { useState, useEffect, useId } from 'react';
import FormFeedback from '../ui/FormFeedback.jsx';

export default function CourseForm({
    isOpen,
    course = null,
    isLoading = false,
    onSubmit,
    onCancel,
}) {
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        is_active: true,
    });
    const { formRef, errors, feedback, resetFeedback, clearFieldError, reportValidation, reportFailure } = useFormFeedback(isLoading);

    useEffect(() => {
        if (course) {
            setFormData({
                title: course.title || '',
                description: course.description || '',
                is_active: course.is_active ?? true,
            });
        } else {
            setFormData({
                title: '',
                description: '',
                is_active: true,
            });
        }
        resetFeedback();
    }, [course, isOpen, resetFeedback]);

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

        if (!formData.title.trim()) {
            newErrors.title = 'اسم الكورس مطلوب';
        }

        if (formData.title.trim().length > 200) {
            newErrors.title = 'اسم الكورس لا يزيد عن 200 حرف';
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

    const isEditMode = !!course;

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
                    {isEditMode ? 'تعديل كورس' : 'إضافة كورس جديد'}
                </h2>

                <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-4">
                    {isDemoMode() && <p className="rounded-lg bg-indigo-50 p-3 text-sm text-indigo-800">يمكنك تجربة النموذج؛ الحفظ معطّل في نسخة العرض.</p>}
                    <FormFeedback message={feedback} isLoading={isLoading} />
                    <div>
                        <label htmlFor={titleId + '-title'} className="block text-sm font-medium text-gray-700 mb-1.5">
                            اسم الكورس
                        </label>
                        <input
                            type="text"
                            id={titleId + '-title'} name="title"
                            required
                            aria-invalid={!!errors.title}
                            aria-describedby={errors.title ? titleId + '-title-error' : undefined}
                            value={formData.title}
                            onChange={handleChange}
                            placeholder="أدخل اسم الكورس"
                            disabled={isLoading}
                            className="w-full px-4 py-3 rounded-lg border border-gray-200 text-sm
                                focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400
                                disabled:bg-gray-50 disabled:opacity-50 transition-all"
                        />
                        {errors.title && (
                            <p id={titleId + '-title-error'} className="text-xs text-red-600 mt-1">{errors.title}</p>
                        )}
                    </div>

                    <div>
                        <label htmlFor={titleId + '-description'} className="block text-sm font-medium text-gray-700 mb-1.5">
                            الوصف (اختياري)
                        </label>
                        <textarea
                            id={titleId + '-description'} name="description"
                            aria-invalid={!!errors.description}
                            aria-describedby={errors.description ? titleId + '-description-error' : undefined}
                            value={formData.description}
                            onChange={handleChange}
                            placeholder="أدخل وصف الكورس"
                            disabled={isLoading}
                            rows={3}
                            className="w-full px-4 py-3 rounded-lg border border-gray-200 text-sm
                                focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400
                                disabled:bg-gray-50 disabled:opacity-50 transition-all resize-none"
                        />
                        {errors.description && <p id={titleId + '-description-error'} className="text-xs text-red-600 mt-1">{errors.description}</p>}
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
                                الكورس نشط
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
                            {isLoading ? 'جاري...' : isEditMode ? 'حفظ التعديلات' : 'إضافة الكورس'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
