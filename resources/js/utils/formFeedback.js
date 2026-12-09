export function readFormFailure(error, fieldNames) {
    const errors = {};
    const formMessages = [];
    const fields = new Set(fieldNames);
    const validation = error?.status === 422 ? error.data?.errors : null;

    if (validation && typeof validation === 'object' && !Array.isArray(validation)) {
        for (const [name, value] of Object.entries(validation)) {
            const message = (Array.isArray(value) ? value : [value])
                .filter(item => typeof item === 'string' && item.trim()).join(' ');
            if (!message) continue;
            if (fields.has(name)) errors[name] = message;
            else formMessages.push(message);
        }
    }

    return {
        errors,
        formError: formMessages.join(' ') || (Object.keys(errors).length ? '' :
            (typeof error?.message === 'string' && error.message.trim() ? error.message : 'تعذر حفظ التغييرات. حاول مجدداً.')),
    };
}
