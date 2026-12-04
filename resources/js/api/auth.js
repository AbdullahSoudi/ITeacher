import { apiRequest } from './client.js';
import { getStoredToken, storeToken, removeStoredToken } from './session.js';

export { getStoredToken, storeToken, removeStoredToken };

/**
 * Login with identifier (student_code/email) and password
 * Returns { user, token }
 */
export async function login(identifier, password) {
    const response = await apiRequest('POST', '/auth/login', {
        identifier,
        password,
    });

    if (response.token) {
        storeToken(response.token);
    }

    return response;
}

/**
 * Logout (delete current token)
 */
export async function logout() {
    const token = getStoredToken();
    try {
        if (token) await apiRequest('POST', '/auth/logout');
    } finally {
        if (getStoredToken() === token) removeStoredToken();
    }
}

/**
 * Get current authenticated user
 */
export async function fetchMe() {
    return await apiRequest('GET', '/auth/me');
}

/**
 * Check if user is authenticated
 */
export function isAuthenticated() {
    return getStoredToken() !== null;
}

export default {
    getStoredToken,
    storeToken,
    removeStoredToken,
    login,
    logout,
    fetchMe,
    isAuthenticated,
};
