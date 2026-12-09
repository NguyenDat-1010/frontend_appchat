import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { CircularProgress, Box } from '@mui/material';
import { useAuth } from '../context/AuthContext';
import { pushConversationId } from '../utils/pushNotifications';

/**
 * Component bảo vệ các route yêu cầu đăng nhập
 */
const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  // Đang kiểm tra phiên đăng nhập từ token
  if (loading) {
    return (
      <Box
        sx={{
          display: 'flex',
          height: '100vh',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  // Nếu chưa đăng nhập, chuyển hướng sang trang đăng nhập
  if (!user) {
    const conversationId = location.pathname === '/' ? pushConversationId(location.search) : null;
    return <Navigate to={conversationId ? `/login?conversation=${conversationId}` : '/login'} replace />;
  }

  return children;
};

export default ProtectedRoute;
