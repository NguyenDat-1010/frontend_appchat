import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import axiosClient, { setMemoryAccessToken, setOnTokenRefreshed } from '../api/axiosClient';
import { disablePush } from '../utils/pushNotifications';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('user');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });

  const [accessToken, setAccessToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setOnTokenRefreshed((newToken) => {
      setAccessToken(newToken);
    });
    return () => setOnTokenRefreshed(null);
  }, []);

  /**
   * Khởi tạo Auth: Khôi phục accessToken từ HttpOnly refreshToken cookie khi tải lại trang
   */
  const initAuth = useCallback(async () => {
    const savedUser = localStorage.getItem('user');
    if (!savedUser) {
      setLoading(false);
      return;
    }

    try {
      const refreshRes = await axiosClient.post('/api/auth/refresh');
      const newAccessToken = refreshRes.data?.accessToken;
      if (!newAccessToken) {
        throw new Error('Khong nhan duoc accessToken');
      }

      setMemoryAccessToken(newAccessToken);
      setAccessToken(newAccessToken);

      // Backend có route GET /api/auth/test_auth trả về { message, user: { userId } }
      const res = await axiosClient.get('/api/auth/test_auth');
      const userId = res.data?.user?.userId;

      if (userId) {
        // Lấy chi tiết thông tin user từ API
        const userRes = await axiosClient.get(`/api/user/${userId}`);
        const userData = userRes.data?.data;
        if (userData) {
          setUser(userData);
          localStorage.setItem('user', JSON.stringify(userData));
        }
      }
    } catch (error) {
      console.error('Lỗi xác thực người dùng khi khởi động:', error);
      setMemoryAccessToken(null);
      setAccessToken(null);
      setUser(null);
      localStorage.removeItem('user');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  const completeAuthSession = async (newAccess) => {
    setMemoryAccessToken(newAccess);
    setAccessToken(newAccess);

    // Lấy thông tin user sau khi có token
    const authCheck = await axiosClient.get('/api/auth/test_auth');
    const userId = authCheck.data?.user?.userId;
    if (userId) {
      const userRes = await axiosClient.get(`/api/user/${userId}`);
      const userData = userRes.data?.data;
      setUser(userData);
      localStorage.setItem('user', JSON.stringify(userData));
    }
  };

  /**
   * Đăng nhập
   */
  const login = async (email, password, turnstileToken) => {
    try {
      const response = await axiosClient.post('/api/auth/login', { email, password, turnstileToken });
      await completeAuthSession(response.data.accessToken);
      return { success: true };
    } catch (error) {
      const message = error.response?.data?.message || 'Đăng nhập thất bại. Vui lòng thử lại!';
      return { success: false, message };
    }
  };

  /**
   * Đăng nhập bằng Google OAuth2 (ID Token)
   */
  const loginWithGoogle = async (idToken) => {
    try {
      const response = await axiosClient.post('/api/auth/google', { idToken });
      await completeAuthSession(response.data.accessToken);
      return { success: true };
    } catch (error) {
      const message = error.response?.data?.message || 'Đăng nhập Google thất bại. Vui lòng thử lại!';
      return { success: false, message };
    }
  };

  /**
   * Đăng ký tài khoản mới
   */
  const register = async (username, email, password, turnstileToken) => {
    try {
      const response = await axiosClient.post('/api/auth/register', {
        username,
        email,
        password,
        turnstileToken,
      });
      return { success: true, data: response.data };
    } catch (error) {
      const message = error.response?.data?.message || 'Đăng ký thất bại. Vui lòng kiểm tra lại!';
      return { success: false, message };
    }
  };

  /**
   * Đăng xuất
   */
  const logout = async () => {
    try {
      await disablePush(user?._id).catch(() => console.warn('Không thể hủy đăng ký thông báo trên máy chủ.'));
      await axiosClient.post('/api/auth/logout');
    } catch (err) {
      console.warn('Lỗi gọi API logout:', err);
    } finally {
      setMemoryAccessToken(null);
      localStorage.removeItem('user');
      setAccessToken(null);
      setUser(null);
    }
  };

  /**
   * Cập nhật thông tin user trong State và LocalStorage sau khi thay đổi avatar/profile
   */
  const updateUser = (updatedData) => {
    setUser((prev) => {
      const merged = { ...prev, ...updatedData };
      localStorage.setItem('user', JSON.stringify(merged));
      return merged;
    });
  };

  const value = {
    user,
    accessToken,
    loading,
    login,
    loginWithGoogle,
    register,
    logout,
    updateUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth phải được dùng bên trong AuthProvider');
  }
  return context;
};
