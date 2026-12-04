import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import * as authApi from '../api/auth.js';
import { advanceSession, clearLegacyStorage, subscribeToInvalidation } from '../api/session.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [verificationFailed, setVerificationFailed] = useState(false);
    const operation = useRef(0);
    const channel = useRef(null);

    const verifySession = useCallback(async () => {
        const requestId = ++operation.current;
        advanceSession();
        setLoading(true);
        setError(null);
        setVerificationFailed(false);
        try {
            const response = await authApi.fetchMe();
            if (requestId === operation.current) setUser(response.user || response);
        } catch (err) {
            if (requestId !== operation.current) return;
            setUser(null);
            if (err.status === 401) return;
            if (err.status === 403 && err.data?.code === 'ACCOUNT_INACTIVE') {
                setError('الحساب غير نشط. تواصل مع المعلم.');
            } else {
                setVerificationFailed(true);
                setError('تعذر التحقق من الجلسة. حاول مجدداً.');
            }
        } finally {
            if (requestId === operation.current) setLoading(false);
        }
    }, []);

    useEffect(() => {
        clearLegacyStorage();
        const unsubscribe = subscribeToInvalidation(reason => {
            ++operation.current;
            setUser(null);
            setLoading(false);
            setVerificationFailed(false);
            setError(reason === 'inactive' ? 'الحساب غير نشط. تواصل مع المعلم.' : 'انتهت الجلسة. سجل الدخول مجدداً.');
        });
        if (typeof BroadcastChannel !== 'undefined') {
            channel.current = new BroadcastChannel('iteacher-auth-events');
            channel.current.onmessage = () => verifySession();
        }
        verifySession();
        return () => {
            ++operation.current;
            unsubscribe();
            channel.current?.close();
            channel.current = null;
        };
    }, [verifySession]);

    const login = async (identifier, password) => {
        const requestId = ++operation.current;
        advanceSession();
        setLoading(true);
        setError(null);
        setVerificationFailed(false);
        try {
            const response = await authApi.login(identifier, password);
            const currentUser = response.user;
            if (requestId === operation.current) {
                advanceSession();
                setUser(currentUser);
                channel.current?.postMessage('changed');
            }
            return currentUser;
        } catch (err) {
            const validation = err.status === 422 && err.data?.errors;
            const message = validation ? Object.values(validation).flat().join(', ') : err.message || 'فشل تسجيل الدخول';
            if (requestId === operation.current) {
                setError(message);
                setUser(null);
            }
            throw new Error(message);
        } finally {
            if (requestId === operation.current) setLoading(false);
        }
    };

    const logout = async () => {
        const requestId = ++operation.current;
        advanceSession();
        setError(null);
        try {
            await authApi.logout();
            if (requestId === operation.current) {
                advanceSession();
                setUser(null);
                setVerificationFailed(false);
                channel.current?.postMessage('changed');
            }
            return true;
        } catch {
            if (requestId === operation.current) setError('تعذر تسجيل الخروج من الخادم. أعد المحاولة.');
            return false;
        }
    };

    return <AuthContext.Provider value={{ user, login, logout, loading, error, verificationFailed, verifySession }}>
        {children}
    </AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
