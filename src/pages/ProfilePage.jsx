import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import {
  Box,
  Container,
  Card,
  CardContent,
  Typography,
  Avatar,
  Button,
  IconButton,
  Divider,
  Alert,
  CircularProgress,
  Stack,
  Tooltip,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import PersonIcon from '@mui/icons-material/Person';
import EmailIcon from '@mui/icons-material/Email';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import CancelIcon from '@mui/icons-material/Cancel';
import { useAuth } from '../context/AuthContext';
import axiosClient from '../api/axiosClient';
import { formatTime } from '../utils/formatters';
import PushSettings from '../components/common/PushSettings';

const ProfilePage = () => {
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();

  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [linkingGoogle, setLinkingGoogle] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleGoogleLink = async ({ credential }) => {
    setLinkingGoogle(true);
    setError('');
    setSuccess('');

    try {
      await axiosClient.post('/api/auth/google/link', { idToken: credential });
      updateUser({ googleLinked: true });
      setSuccess('Đã liên kết tài khoản Google.');
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể liên kết Google. Vui lòng thử lại.');
    } finally {
      setLinkingGoogle(false);
    }
  };

  // Xử lý khi người dùng chọn file ảnh từ máy tính
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Kiểm tra định dạng file (chỉ chấp nhận ảnh)
    if (!file.type.startsWith('image/')) {
      setError('Vui lòng chỉ chọn tệp hình ảnh (jpg, png, gif, webp...)');
      return;
    }

    // Giới hạn kích thước file (tối đa 5MB)
    const MAX_SIZE = 5 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      setError('Kích thước ảnh không được vượt quá 5MB');
      return;
    }

    setError('');
    setSelectedFile(file);

    // Tạo URL xem trước ảnh (Preview) ngay lập tức
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
  };

  // Hủy ảnh vừa chọn, quay về ảnh cũ
  const handleCancelSelect = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl('');
    setError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Gửi FormData file ảnh lên Backend để cập nhật
  const handleSaveAvatar = async () => {
    if (!selectedFile) return;

    setUploading(true);
    setError('');
    setSuccess('');

    try {
      /**
       * Gửi tệp avatar lên backend qua định dạng multipart/form-data
       * API: PATCH /api/user/profile
       */
      const formData = new FormData();
      formData.append('avatar', selectedFile);

      const res = await axiosClient.patch('/api/user/profile', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      // Lấy dữ liệu user mới từ backend response
      const updatedUser = res.data?.user || res.data?.data;
      if (updatedUser) {
        updateUser(updatedUser);
      } else if (res.data?.avatar) {
        updateUser({ avatar: res.data.avatar });
      }

      setSuccess('Cập nhật ảnh đại diện thành công!');
      setSelectedFile(null);
      setPreviewUrl('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (err) {
      console.error('Lỗi khi tải ảnh đại diện:', err);
      const message =
        err.response?.data?.message ||
        'Không thể cập nhật ảnh đại diện. Vui lòng kiểm tra lại phía backend!';
      setError(message);
    } finally {
      setUploading(false);
    }
  };

  // Hiển thị ảnh hiện tại hoặc ảnh vừa chọn preview
  const currentAvatarSrc = previewUrl || user?.avatar || '';

  return (
    <Box sx={{ minHeight: '100vh', backgroundColor: '#f0f2f5', py: { xs: 2, sm: 4 } }}>
      <Container maxWidth="sm">
        {/* Nút quay lại */}
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
          <IconButton
            aria-label="Quay lại trang chat"
            onClick={() => navigate('/')}
            sx={{ mr: 1.5, backgroundColor: '#ffffff', boxShadow: 1, '&:hover': { backgroundColor: '#f5f5f5' } }}
          >
            <ArrowBackIcon />
          </IconButton>
          <Typography variant="h5" fontWeight="bold">
            Hồ Sơ Cá Nhân
          </Typography>
        </Box>

        {/* Thông báo lỗi / thành công */}
        {error && (
          <Alert severity="error" sx={{ mb: 2.5 }}>
            {error}
          </Alert>
        )}
        {success && (
          <Alert severity="success" sx={{ mb: 2.5 }}>
            {success}
          </Alert>
        )}

        <Card sx={{ borderRadius: 3, boxShadow: 3, overflow: 'hidden' }}>
          {/* Banner màu nền trên đầu card */}
          <Box sx={{ height: 110, backgroundColor: '#1976d2', position: 'relative' }} />

          <CardContent sx={{ p: { xs: 2, sm: 4 }, pt: 0, position: 'relative', overflowWrap: 'anywhere' }}>
            {/* Khu vực Avatar với nút bấm đổi ảnh */}
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                mt: -7,
                mb: 3,
              }}
            >
              <Box sx={{ position: 'relative' }}>
                <Avatar
                  src={currentAvatarSrc}
                  alt={user?.username}
                  sx={{
                    width: 120,
                    height: 120,
                    border: '4px solid #ffffff',
                    boxShadow: 3,
                    fontSize: '3rem',
                    bgcolor: '#1565c0',
                  }}
                >
                  {user?.username?.charAt(0).toUpperCase()}
                </Avatar>

                {/* Input chọn file ẩn */}
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept="image/*"
                  style={{ display: 'none' }}
                />

                {/* Nút Camera để mở hộp thoại chọn file */}
                <Tooltip title="Chọn ảnh đại diện mới từ máy tính">
                  <IconButton
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    sx={{
                      position: 'absolute',
                      bottom: 4,
                      right: 4,
                      backgroundColor: '#1976d2',
                      color: '#ffffff',
                      boxShadow: 2,
                      '&:hover': { backgroundColor: '#115293' },
                    }}
                    size="small"
                  >
                    <PhotoCameraIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Box>

              <Typography variant="h6" fontWeight="bold" sx={{ mt: 1.5 }}>
                {user?.username}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {user?.email}
              </Typography>

              {/* Nút lưu/hủy khi vừa chọn ảnh mới */}
              {selectedFile && (
                <Stack direction="row" useFlexGap flexWrap="wrap" justifyContent="center" spacing={1.5} sx={{ mt: 2.5 }}>
                  <Button
                    variant="outlined"
                    color="inherit"
                    startIcon={<CancelIcon />}
                    onClick={handleCancelSelect}
                    disabled={uploading}
                  >
                    Hủy
                  </Button>
                  <Button
                    variant="contained"
                    color="primary"
                    startIcon={
                      uploading ? <CircularProgress size={18} color="inherit" /> : <CloudUploadIcon />
                    }
                    onClick={handleSaveAvatar}
                    disabled={uploading}
                  >
                    {uploading ? 'Đang lưu...' : 'Lưu ảnh mới'}
                  </Button>
                </Stack>
              )}
            </Box>

            <Divider sx={{ my: 2 }} />

            {/* Thông tin chi tiết tài khoản (Chỉ hiển thị, không click) */}
            <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 2, textTransform: 'uppercase', letterSpacing: 0.5 }}>
              Chi tiết tài khoản
            </Typography>

            <Stack spacing={2}>
              {/* Tên người dùng */}
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  p: 2,
                  bgcolor: '#f8f9fa',
                  borderRadius: 2,
                  border: '1px solid #e0e0e0',
                  userSelect: 'none',
                  cursor: 'default',
                  pointerEvents: 'none',
                }}
              >
                <Box
                  sx={{
                    mr: 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 42,
                    height: 42,
                    flexShrink: 0,
                    borderRadius: 2,
                    bgcolor: '#e3f2fd',
                    color: '#1976d2',
                  }}
                >
                  <PersonIcon />
                </Box>
                <Box sx={{ flexGrow: 1 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={500} display="block">
                    Tên người dùng
                  </Typography>
                  <Typography variant="body1" fontWeight={600} color="text.primary">
                    {user?.username || '—'}
                  </Typography>
                </Box>
              </Box>

              {/* Địa chỉ Email */}
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  p: 2,
                  bgcolor: '#f8f9fa',
                  borderRadius: 2,
                  border: '1px solid #e0e0e0',
                  userSelect: 'none',
                  cursor: 'default',
                  pointerEvents: 'none',
                }}
              >
                <Box
                  sx={{
                    mr: 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 42,
                    height: 42,
                    flexShrink: 0,
                    borderRadius: 2,
                    bgcolor: '#e3f2fd',
                    color: '#1976d2',
                  }}
                >
                  <EmailIcon />
                </Box>
                <Box sx={{ flexGrow: 1 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={500} display="block">
                    Địa chỉ Email
                  </Typography>
                  <Typography variant="body1" fontWeight={600} color="text.primary">
                    {user?.email || '—'}
                  </Typography>
                </Box>
              </Box>

              {/* Ngày tham gia */}
              {user?.createdAt && (
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    p: 2,
                    bgcolor: '#f8f9fa',
                    borderRadius: 2,
                    border: '1px solid #e0e0e0',
                    userSelect: 'none',
                    cursor: 'default',
                    pointerEvents: 'none',
                  }}
                >
                  <Box
                    sx={{
                      mr: 2,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: 42,
                      height: 42,
                      flexShrink: 0,
                      borderRadius: 2,
                      bgcolor: '#e3f2fd',
                      color: '#1976d2',
                    }}
                  >
                    <CalendarTodayIcon />
                  </Box>
                  <Box sx={{ flexGrow: 1 }}>
                    <Typography variant="caption" color="text.secondary" fontWeight={500} display="block">
                      Ngày tham gia
                    </Typography>
                    <Typography variant="body1" fontWeight={600} color="text.primary">
                      {formatTime(user.createdAt)}
                    </Typography>
                  </Box>
                </Box>
              )}
            </Stack>

            <PushSettings key={user?._id} userId={user?._id} />

            {import.meta.env.VITE_GOOGLE_CLIENT_ID && (
              <Box sx={{ mt: 3 }}>
                <Divider sx={{ mb: 2 }} />
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  Liên kết Google
                </Typography>
                {user?.googleLinked ? (
                  <Typography variant="body2" color="text.secondary">Đã liên kết</Typography>
                ) : linkingGoogle ? (
                  <CircularProgress size={24} aria-label="Đang liên kết Google" />
                ) : (
                  <>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                      Chọn tài khoản Google có cùng email với tài khoản AppChat.
                    </Typography>
                    <GoogleLogin
                      text="continue_with"
                      onSuccess={handleGoogleLink}
                      onError={() => {
                        setSuccess('');
                        setError('Không thể liên kết Google. Vui lòng thử lại.');
                      }}
                    />
                  </>
                )}
              </Box>
            )}
          </CardContent>
        </Card>
      </Container>
    </Box>
  );
};

export default ProfilePage;
