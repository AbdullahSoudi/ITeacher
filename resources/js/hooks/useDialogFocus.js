import { useEffect, useRef } from 'react';

const stack = [];
function focusable(root) {
    return [...root.querySelectorAll('a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])')]
        .filter(node => !node.disabled && node.getClientRects().length && node.tabIndex >= 0);
}

// Shared keyboard/focus behavior for the existing overlay dialogs.
export function useDialogFocus(open, onClose, busy = false) {
    const ref = useRef(null);
    const latest = useRef({ onClose, busy });
    latest.current = { onClose, busy };
    useEffect(() => {
        const root = ref.current;
        if (!open || !root) return;
        const previous = document.activeElement;
        stack.push(root);
        const top = () => stack[stack.length - 1] === root;
        const first = () => focusable(root)[0] || root;
        const onKey = event => {
            if (!top()) return;
            if (event.key === 'Escape') {
                event.preventDefault();
                if (!latest.current.busy) latest.current.onClose?.();
            } else if (event.key === 'Tab') {
                const items = focusable(root);
                const index = items.indexOf(document.activeElement);
                if (!items.length || index < 0 || (event.shiftKey ? index === 0 : index === items.length - 1)) {
                    event.preventDefault();
                    (event.shiftKey ? items.at(-1) : items[0] || root)?.focus();
                }
            }
        };
        const onFocus = event => { if (top() && !root.contains(event.target)) first().focus(); };
        document.addEventListener('keydown', onKey);
        document.addEventListener('focusin', onFocus);
        first().focus();
        return () => {
            const wasTop = top();
            const i = stack.lastIndexOf(root);
            if (i >= 0) stack.splice(i, 1);
            document.removeEventListener('keydown', onKey);
            document.removeEventListener('focusin', onFocus);
            if (wasTop && previous?.isConnected) previous.focus();
        };
    }, [open]);
    return ref;
}
