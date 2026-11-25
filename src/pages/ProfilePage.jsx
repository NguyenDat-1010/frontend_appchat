import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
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
  Chip,
  TextField,
  InputAdornment,
  Stack,
  Tooltip,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import PersonIcon from '@mui/icons-material/Person';
import EmailIcon from '@mui/icons-material/Email';
import BadgeIcon from '@mui/icons-material/Badge';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import CancelIcon from '@mui/icons-material/Cancel';
import OnlineBadge from '../components/common/OnlineBadge';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import axiosClient from '../api/axiosClient';
import { formatTime } from '../utils/formatters';

const ProfilePage = () => {
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const { socket } = useSocket();

  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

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
       * API chuẩn: PUT /api/user/profile (hoặc theo API mà backend bạn định nghĩa)
       */
      const formData = new FormData();
      formData.append('avatar', selectedFile);

      const res = await axiosClient.put('/api/user/profile', formData, {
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
    <Box sx={{ minHeight: '100vh', backgroundColor: '#f0f2f5', py: 4 }}>
      <Container maxWidth="sm">
        {/* Nút quay lại */}
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
          <IconButton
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

          <CardContent sx={{ p: 4, pt: 0, position: 'relative' }}>
            {/* Khu vực Avatar với nút bấm đổi ảnh */}
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                mt: -7,
                mb: 3,
              }}
            >
              <Box sx={{ position: 'relative' }}>
                <OnlineBadge isOnline={Boolean(socket?.connected)}>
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
                </OnlineBadge>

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

              {/* Nhãn trạng thái Online */}
              <Chip
                label={socket?.connected ? 'Đang hoạt động' : 'Ngoại tuyến'}
                color={socket?.connected ? 'success' : 'default'}
                size="small"
                variant="outlined"
                sx={{ mt: 1, fontWeight: 500 }}
              />

              {/* Nút lưu/hủy khi vừa chọn ảnh mới */}
              {selectedFile && (
                <Stack direction="row" spacing={1.5} sx={{ mt: 2.5 }}>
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

            {/* Thông tin chi tiết tài khoản (Chỉ xem) */}
            <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 2, textTransform: 'uppercase', letterSpacing: 0.5 }}>
              Chi tiết tài khoản
            </Typography>

            <Stack spacing={2.5}>
              <TextField
                label="Tên người dùng (Username)"
                value={user?.username || ''}
                fullWidth
                size="small"
                InputProps={{
                  readOnly: true,
                  startAdornment: (
                    <InputAdornment position="start">
                      <PersonIcon color="action" />
                    </InputAdornment>
                  ),
                }}
                helperText="Tên người dùng không thể chỉnh sửa tại đây"
              />

              <TextField
                label="Địa chỉ Email"
                value={user?.email || ''}
                fullWidth
                size="small"
                InputProps={{
                  readOnly: true,
                  startAdornment: (
                    <InputAdornment position="start">
                      <EmailIcon color="action" />
                    </InputAdornment>
                  ),
                }}
                helperText="Email dùng để đăng nhập vào hệ thống"
              />

              <TextField
                label="Mã định danh tài khoản (User ID)"
                value={user?._id || user?.id || ''}
                fullWidth
                size="small"
                InputProps={{
                  readOnly: true,
                  startAdornment: (
                    <InputAdornment position="start">
                      <BadgeIcon color="action" />
                    </InputAdornment>
                  ),
                }}
              />

              {user?.createdAt && (
                <TextField
                  label="Ngày tham gia"
                  value={formatTime(user.createdAt)}
                  fullWidth
                  size="small"
                  InputProps={{
                    readOnly: true,
                  }}
                />
              )}
            </Stack>
          </CardContent>
        </Card>
      </Container>
    </Box>
  );
};

export default ProfilePage;
