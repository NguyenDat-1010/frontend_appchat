import axios from 'axios';

// Bản deploy phục vụ API trên cùng origin với frontend.
export const apiOrigin = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:4000' : '');

const axiosClient = axios.create({
  baseURL: apiOrigin,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Lưu accessToken trong memory thay vì localStorage để hạn chế rủi ro XSS
let memoryAccessToken = null;
let onTokenRefreshedCallback = null;

export const setMemoryAccessToken = (token) => {
  memoryAccessToken = token || null;
};

export const setOnTokenRefreshed = (callback) => {
  onTokenRefreshedCallback = callback;
};

// Flag và hàng đợi để tránh gọi refresh token nhiều lần cùng lúc khi có nhiều request 401
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

/**
 * Request Interceptor: Tự động gắn token JWT vào Header Authorization: Bearer <token>
 */
axiosClient.interceptors.request.use(
  (config) => {
    if (memoryAccessToken) {
      config.headers.Authorization = `Bearer ${memoryAccessToken}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

/**
 * Response Interceptor: Xử lý khi token hết hạn (401), tự động gọi API refresh token (qua HttpOnly Cookie)
 */
axiosClient.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // Lỗi ID token Google cần hiển thị trực tiếp, kể cả khi người dùng đã đăng nhập.
    if (error.response?.status === 401 &&
        error.response.data?.code !== 'GOOGLE_CREDENTIAL_REJECTED' &&
        originalRequest && !originalRequest._retry &&
        !['/api/auth/refresh', '/api/auth/login', '/api/auth/register', '/api/auth/register/resend'].includes(originalRequest.url)) {
      if (isRefreshing) {
        // Đưa request vào hàng đợi chờ refresh token hoàn tất
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return axiosClient(originalRequest);
          })
          .catch((err) => {
            return Promise.reject(err);
          });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        // Gọi API backend cấp phát access token mới (refreshToken tự gửi qua HttpOnly cookie)
        const res = await axios.post('/api/auth/refresh', {}, { baseURL: apiOrigin, withCredentials: true });

        const { accessToken: newAccessToken } = res.data;

        setMemoryAccessToken(newAccessToken);
        if (onTokenRefreshedCallback) {
          onTokenRefreshedCallback(newAccessToken);
        }

        axiosClient.defaults.headers.common.Authorization = `Bearer ${newAccessToken}`;
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;

        processQueue(null, newAccessToken);
        return axiosClient(originalRequest);
      } catch (refreshError) {
        // Khi refresh token không hợp lệ hoặc đã hết hạn
        processQueue(refreshError, null);
        setMemoryAccessToken(null);
        localStorage.removeItem('user');
        const { pathname, search } = window.location;
        const conversation = pathname === '/' ? new URLSearchParams(search).get('conversation') : null;
        window.location.href = /^[a-f0-9]{24}$/i.test(conversation) ? `/login?conversation=${conversation}` : '/login';
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default axiosClient;
