const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

function getToken() {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('access_token');
}

async function apiFetch(path, options = {}) {
    const token = getToken();
    const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
    };

    const res = await fetch(`${API_URL}${path}`, { ...options, headers });

    if (res.status === 401) {
        // Try refresh
        const refreshToken = localStorage.getItem('refresh_token');
        if (refreshToken) {
            const refreshRes = await fetch(`${API_URL}/api/auth/refresh`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ refreshToken }),
            });
            if (refreshRes.ok) {
                const data = await refreshRes.json();
                localStorage.setItem('access_token', data.data.accessToken);
                localStorage.setItem('refresh_token', data.data.refreshToken);
                // Retry original request
                headers['Authorization'] = `Bearer ${data.data.accessToken}`;
                return fetch(`${API_URL}${path}`, { ...options, headers });
            }
        }
        // Force logout
        localStorage.clear();
        window.location.href = '/login';
    }

    return res;
}

export const api = {
    get: (path) => apiFetch(path, { method: 'GET' }),
    post: (path, body) => apiFetch(path, { method: 'POST', body: JSON.stringify(body) }),
    put: (path, body) => apiFetch(path, { method: 'PUT', body: JSON.stringify(body) }),
    patch: (path, body) => apiFetch(path, { method: 'PATCH', body: JSON.stringify(body) }),
    delete: (path) => apiFetch(path, { method: 'DELETE' }),

    // Auth helpers
    async login(identifier, password) {
        const res = await this.post('/api/auth/login', { identifier, password });
        const data = await res.json();
        if (data.success) {
            localStorage.setItem('access_token', data.data.accessToken);
            localStorage.setItem('refresh_token', data.data.refreshToken);
            localStorage.setItem('user', JSON.stringify(data.data.user));
        }
        return data;
    },

    getUser() {
        if (typeof window === 'undefined') return null;
        const u = localStorage.getItem('user');
        return u ? JSON.parse(u) : null;
    },

    logout() {
        localStorage.clear();
        window.location.href = '/login';
    },
};

export default api;
