import React from 'react';
import { Navigate } from 'react-router-dom';
import { CircularProgress, Box } from '@mui/material';
import { useAuth } from '../context/AuthContext';

/**
 * Component bảo vệ các route yêu cầu đăng nhập
 */
const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();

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
    return <Navigate to="/login" replace />;
  }

  return children;
};

export default ProtectedRoute;
