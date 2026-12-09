export default function FormFeedback({ message, isLoading }) {
    return <>
        {message && <div role="alert" tabIndex={-1} data-form-feedback
            className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {message}
        </div>}
        <p role="status" aria-live="polite" className={isLoading ? 'text-sm text-indigo-700' : 'sr-only'}>
            {isLoading ? 'جاري حفظ التغييرات...' : ''}
        </p>
    </>;
}
