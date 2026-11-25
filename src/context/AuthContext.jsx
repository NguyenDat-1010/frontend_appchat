import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import axiosClient from '../api/axiosClient';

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

  const [accessToken, setAccessToken] = useState(() => localStorage.getItem('accessToken') || null);
  const [refreshToken, setRefreshToken] = useState(() => localStorage.getItem('refreshToken') || null);
  const [loading, setLoading] = useState(true);

  /**
   * Khởi tạo Auth: Kiểm tra token hợp lệ khi khởi động app hoặc tải lại trang
   */
  const initAuth = useCallback(async () => {
    const token = localStorage.getItem('accessToken');
    if (!token) {
      setLoading(false);
      return;
    }

    try {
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
      // Nếu token không hợp lệ và refresh token thất bại, xoá dữ liệu
      logout();
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  /**
   * Đăng nhập
   */
  const login = async (email, password) => {
    try {
      const response = await axiosClient.post('/api/auth/login', { email, password });
      const { accessToken: newAccess, refreshToken: newRefresh } = response.data;

      localStorage.setItem('accessToken', newAccess);
      localStorage.setItem('refreshToken', newRefresh);
      setAccessToken(newAccess);
      setRefreshToken(newRefresh);

      // Lấy thông tin user sau khi có token
      const authCheck = await axiosClient.get('/api/auth/test_auth');
      const userId = authCheck.data?.user?.userId;
      if (userId) {
        const userRes = await axiosClient.get(`/api/user/${userId}`);
        const userData = userRes.data?.data;
        setUser(userData);
        localStorage.setItem('user', JSON.stringify(userData));
      }

      return { success: true };
    } catch (error) {
      const message = error.response?.data?.message || 'Đăng nhập thất bại. Vui lòng thử lại!';
      return { success: false, message };
    }
  };

  /**
   * Đăng ký tài khoản mới
   */
  const register = async (username, email, password) => {
    try {
      const response = await axiosClient.post('/api/auth/register', {
        username,
        email,
        password,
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
      const token = localStorage.getItem('refreshToken');
      if (token) {
        await axiosClient.post('/api/auth/logout', { refreshToken: token });
      }
    } catch (err) {
      console.warn('Lỗi gọi API logout:', err);
    } finally {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      setAccessToken(null);
      setRefreshToken(null);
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
    refreshToken,
    loading,
    login,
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
