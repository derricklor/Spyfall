import { useState, useCallback } from 'react';

let fallbackId = 0;

function nextToastId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    fallbackId += 1;
    return `toast-${Date.now()}-${fallbackId}`;
}

export function useToasts(durationMs = 3000) {
    const [toasts, setToasts] = useState([]);

    const closeToast = useCallback((id) => {
        setToasts(prev => prev.filter(toast => toast.id !== id));
    }, []);

    const showToast = useCallback((message, variant = 'info') => {
        const id = nextToastId();
        setToasts(prev => [...prev, { id, message, variant }]);
        setTimeout(() => closeToast(id), durationMs);
    }, [closeToast, durationMs]);

    return { toasts, showToast, closeToast };
}
