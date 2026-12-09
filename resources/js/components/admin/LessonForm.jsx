import { isDemoMode } from '../../utils/demo.js';
import { useDialogFocus } from '../../hooks/useDialogFocus.js';
import { useFormFeedback } from '../../hooks/useFormFeedback.js';
import { useState, useEffect, useId } from 'react';
import { validateYouTubeUrl } from '../../api/admin/lessons';
import FormFeedback from '../ui/FormFeedback.jsx';

export default function LessonForm({
    isOpen,
    lesson = null,
    isLoading = false,
    onSubmit,
    onCancel,
    isEdit = false,
}) {
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        youtube_url: '',
        order: null,
    });
    const { formRef, errors, feedback, resetFeedback, clearFieldError, reportValidation, reportFailure } = useFormFeedback(isLoading);
    const [youtubeUrlError, setYoutubeUrlError] = useState('');

    useEffect(() => {
        if (lesson) {
            setFormData({
                title: lesson.title || '',
                description: lesson.description || '',
                youtube_url: lesson.youtube_url || '',
                order: lesson.order || null,
            });
        } else {
            setFormData({
                title: '',
                description: '',
                youtube_url: '',
                order: null,
            });
        }
        resetFeedback();
        setYoutubeUrlError('');
    }, [lesson, isOpen, resetFeedback]);

    const handleChange = (e) => {
        const { name, value, type } = e.target;
        const newValue = type === 'number' ? (value ? parseInt(value) : null) : value;

        setFormData(prev => ({
            ...prev,
            [name]: newValue,
        }));

        clearFieldError(name);

        // Validate YouTube URL in real-time
        if (name === 'youtube_url') {
            if (value && !validateYouTubeUrl(value)) {
                setYoutubeUrlError('رابط YouTube غير صحيح. تأكد من صيغة الرابط');
            } else {
                setYoutubeUrlError('');
            }
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isLoading || isDemoMode()) return;
        resetFeedback();
        const newErrors = {};

        if (!formData.title.trim()) {
            newErrors.title = 'عنوان الدرس مطلوب';
        }

        if (formData.title.trim().length > 200) {
            newErrors.title = 'العنوان لا يزيد عن 200 حرف';
        }

        if (!formData.youtube_url.trim()) {
            newErrors.youtube_url = 'رابط YouTube مطلوب';
        } else if (!validateYouTubeUrl(formData.youtube_url)) {
            newErrors.youtube_url = 'رابط YouTube غير صحيح';
        }

        if (isEdit && formData.order === null) {
            newErrors.order = 'ترتيب الدرس مطلوب';
        } else if (formData.order !== null && formData.order < 1) {
            newErrors.order = 'الترتيب يجب أن يكون رقماً موجباً';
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
    const urlError = errors.youtube_url || youtubeUrlError;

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
                    {isEdit ? 'تعديل درس' : 'إضافة درس جديد'}
                </h2>

                <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-4">
                    {isDemoMode() && <p className="rounded-lg bg-indigo-50 p-3 text-sm text-indigo-800">يمكنك تجربة النموذج؛ الحفظ معطّل في نسخة العرض.</p>}
                    <FormFeedback message={feedback} isLoading={isLoading} />
                    <div>
                        <label htmlFor={titleId + '-title'} className="block text-sm font-medium text-gray-700 mb-1.5">
                            عنوان الدرس
                        </label>
                        <input
                            type="text"
                            id={titleId + '-title'} name="title"
                            required
                            aria-invalid={!!errors.title}
                            aria-describedby={errors.title ? titleId + '-title-error' : undefined}
                            value={formData.title}
                            onChange={handleChange}
                            placeholder="أدخل عنوان الدرس"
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
                            placeholder="أدخل وصف الدرس"
                            disabled={isLoading}
                            rows={2}
                            className="w-full px-4 py-3 rounded-lg border border-gray-200 text-sm
                                focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400
                                disabled:bg-gray-50 disabled:opacity-50 transition-all resize-none"
                        />
                        {errors.description && <p id={titleId + '-description-error'} className="text-xs text-red-600 mt-1">{errors.description}</p>}
                    </div>

                    <div>
                        <label htmlFor={titleId + '-youtube_url'} className="block text-sm font-medium text-gray-700 mb-1.5">
                            رابط YouTube
                        </label>
                        <input
                            type="url"
                            id={titleId + '-youtube_url'} name="youtube_url"
                            dir="ltr"
                            required
                            aria-invalid={!!urlError}
                            aria-describedby={urlError ? titleId + '-youtube-error' : undefined}
                            value={formData.youtube_url}
                            onChange={handleChange}
                            placeholder="https://www.youtube.com/watch?v=..."
                            disabled={isLoading}
                            className={`w-full px-4 py-3 rounded-lg border text-sm
                                focus:outline-none focus:ring-2 focus:border-indigo-400
                                disabled:bg-gray-50 disabled:opacity-50 transition-all
                                ${urlError ? 'border-red-300 focus:ring-red-300' : 'border-gray-200 focus:ring-indigo-300'}`}
                        />
                        {urlError && (
                            <p id={titleId + '-youtube-error'} className="text-xs text-red-600 mt-1">{urlError}</p>
                        )}
                    </div>

                    {isEdit && (
                        <div>
                            <label htmlFor={titleId + '-order'} className="block text-sm font-medium text-gray-700 mb-1.5">
                                ترتيب الدرس
                            </label>
                            <input
                                type="number"
                                id={titleId + '-order'} name="order"
                                required
                                aria-invalid={!!errors.order}
                                aria-describedby={errors.order ? titleId + '-order-error' : undefined}
                                value={formData.order || ''}
                                onChange={handleChange}
                                placeholder="أدخل رقم الترتيب"
                                disabled={isLoading}
                                min="1"
                                className="w-full px-4 py-3 rounded-lg border border-gray-200 text-sm
                                    focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400
                                    disabled:bg-gray-50 disabled:opacity-50 transition-all"
                            />
                            {errors.order && (
                                <p id={titleId + '-order-error'} className="text-xs text-red-600 mt-1">{errors.order}</p>
                            )}
                        </div>
                    )}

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
                            {isLoading ? 'جاري...' : isEdit ? 'حفظ التعديلات' : 'إضافة الدرس'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
