import { useState, useEffect, useRef, useCallback } from 'react';

export function useToast() {
    const [toasts, setToasts] = useState([]);
    const nextId = useRef(0);
    const timers = useRef(new Map());
    useEffect(() => () => { for (const timer of timers.current.values()) clearTimeout(timer); timers.current.clear(); }, []);

    const show = useCallback((message, type = 'success', duration = 3000) => {
        const id = ++nextId.current;
        setToasts(prev => [...prev, { id, message, type }]);

        if (duration > 0) {
            timers.current.set(id, setTimeout(() => {
                timers.current.delete(id);
                setToasts(prev => prev.filter(t => t.id !== id));
            }, duration));
        }

        return id;
    }, []);

    const remove = useCallback((id) => {
        clearTimeout(timers.current.get(id));
        timers.current.delete(id);
        setToasts(prev => prev.filter(t => t.id !== id));
    }, []);

    return { toasts, show, remove };
}

export default function Toast({ toasts, onRemove }) {
    return (
        <div className="fixed top-4 left-4 z-[70] space-y-2 max-w-sm" role="status" aria-live="polite">
            {toasts.map(toast => (
                <div
                    key={toast.id}
                    className={`p-4 rounded-lg shadow-lg text-white text-sm animate-slide-in-left ${
                        toast.type === 'success' ? 'bg-green-500' :
                        toast.type === 'error' ? 'bg-red-500' :
                        toast.type === 'info' ? 'bg-blue-500' :
                        'bg-amber-500'
                    }`}
                >
                    <div className="flex items-start justify-between gap-2">
                        <span>{toast.message}</span>
                        <button
                            type="button"
                            aria-label="إغلاق الإشعار"
                            onClick={() => onRemove(toast.id)}
                            className="mt-0.5 text-lg hover:opacity-75"
                        >
                            ×
                        </button>
                    </div>
                </div>
            ))}
        </div>
    );
}
