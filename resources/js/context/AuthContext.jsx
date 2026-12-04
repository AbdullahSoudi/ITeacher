import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import * as authApi from '../api/auth.js';
import { subscribeToInvalidation } from '../api/session.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [verificationFailed, setVerificationFailed] = useState(false);
    const operation = useRef(0);

    const verifySession = useCallback(async () => {
        const requestId = ++operation.current;
        const token = authApi.getStoredToken();
        setLoading(true);
        setError(null);
        setVerificationFailed(false);

        try {
            if (!token) {
                setUser(null);
                return;
            }
            const response = await authApi.fetchMe();
            if (requestId === operation.current && authApi.getStoredToken() === token) {
                setUser(response.user || response);
            }
        } catch (err) {
            if (requestId !== operation.current) return;
            setUser(null);
            // Only the API's explicit session-invalid response clears the token.
            if (authApi.getStoredToken() === token) {
                setVerificationFailed(true);
                setError('تعذر التحقق من الجلسة. حاول مجدداً.');
            } else {
                setError(err.message);
            }
        } finally {
            if (requestId === operation.current) setLoading(false);
        }
    }, []);

    useEffect(() => {
        const unsubscribe = subscribeToInvalidation(reason => {
            ++operation.current;
            setUser(null);
            setLoading(false);
            setVerificationFailed(false);
            setError(reason === 'inactive'
                ? 'الحساب غير نشط. تواصل مع المعلم.'
                : 'انتهت الجلسة. سجل الدخول مجدداً.');
        });
        verifySession();
        return () => {
            ++operation.current;
            unsubscribe();
        };
    }, [verifySession]);

    const login = async (identifier, password) => {
        ++operation.current;
        setLoading(true);
        setError(null);
        setVerificationFailed(false);
        try {
            const response = await authApi.login(identifier, password);
            const currentUser = response.user || response;
            setUser(currentUser);
            return currentUser;
        } catch (err) {
            const validation = err.status === 422 && err.data?.errors;
            const message = validation
                ? Object.values(validation).flat().join(', ')
                : (err.status === 401 ? 'بيانات الدخول غير صحيحة' : err.message || 'فشل تسجيل الدخول');
            setError(message);
            setUser(null);
            setVerificationFailed(Boolean(authApi.getStoredToken()));
            throw new Error(message);
        } finally {
            setLoading(false);
        }
    };

    const logout = async () => {
        ++operation.current;
        setLoading(true);
        try {
            await authApi.logout();
            setError(null);
        } catch {
            setError('تم تسجيل الخروج محلياً، ولم يتم تأكيد إلغاء الجلسة على الخادم.');
        } finally {
            setUser(null);
            setVerificationFailed(false);
            setLoading(false);
        }
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, loading, error, verificationFailed, verifySession }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}
