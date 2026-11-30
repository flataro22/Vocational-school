// src/utils/api.js
import { API_BASE_URL } from '../config/api';

let authToken = null;

export const setAuthToken = (token) => {
    authToken = token;
};

export const getAuthToken = () => authToken;

export const clearAuthToken = () => {
    authToken = null;
};

const buildHeaders = (extra = {}) => ({
    'Content-Type': 'application/json',
    ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    ...extra,
});

export class ApiError extends Error {
    constructor(message, status, payload) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.payload = payload;
    }
}

export const apiRequest = async (path, options = {}) => {
    const url = `${API_BASE_URL}${path}`;
    const config = {
        ...options,
        headers: buildHeaders(options.headers || {}),
    };

    if (options.body && typeof options.body !== 'string') {
        config.body = JSON.stringify(options.body);
    }

    let response;
    try {
        response = await fetch(url, config);
    } catch (networkError) {
        throw new ApiError(
            'Unable to reach the server. Check your connection.',
            0,
            null
        );
    }

    let data = null;
    const text = await response.text();
    if (text) {
        try {
            data = JSON.parse(text);
        } catch {
            data = { message: text };
        }
    }

    if (!response.ok) {
        throw new ApiError(
            data?.message || `Request failed (${response.status})`,
            response.status,
            data
        );
    }

    return data;
};

export const api = {
    get: (path) => apiRequest(path, { method: 'GET' }),
    post: (path, body) => apiRequest(path, { method: 'POST', body }),
    patch: (path, body) => apiRequest(path, { method: 'PATCH', body }),
    put: (path, body) => apiRequest(path, { method: 'PUT', body }),
    del: (path) => apiRequest(path, { method: 'DELETE' }),
};