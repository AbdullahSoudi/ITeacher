import { useCallback, useEffect, useRef, useState } from 'react';
import { readFormFailure } from '../utils/formFeedback.js';

export function useFormFeedback(isLoading) {
    const formRef = useRef(null);
    const focusPending = useRef(false);
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState('');

    const resetFeedback = useCallback(() => {
        focusPending.current = false;
        setErrors({});
        setFormError('');
    }, []);

    const clearFieldError = name => setErrors(previous => {
        const next = { ...previous };
        delete next[name];
        return next;
    });

    const reportValidation = nextErrors => {
        focusPending.current = true;
        setErrors(nextErrors);
        setFormError('');
    };

    const reportFailure = error => {
        const names = Array.from(formRef.current?.elements || []).map(field => field.name).filter(Boolean);
        const feedback = readFormFailure(error, names);
        focusPending.current = true;
        setErrors(feedback.errors);
        setFormError(feedback.formError);
    };

    useEffect(() => {
        if (isLoading || !focusPending.current || !formRef.current) return;
        focusPending.current = false;
        const invalid = Array.from(formRef.current.elements)
            .find(field => field.getAttribute('aria-invalid') === 'true' && !field.disabled);
        (invalid || formRef.current.querySelector('[data-form-feedback]'))?.focus();
    }, [errors, formError, isLoading]);

    return {
        formRef, errors, resetFeedback, clearFieldError, reportValidation, reportFailure,
        feedback: formError || (Object.keys(errors).length ? 'راجع الحقول المحددة ثم حاول الحفظ مرة أخرى.' : ''),
    };
}
