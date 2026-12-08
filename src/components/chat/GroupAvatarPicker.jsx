import React, { useEffect, useRef, useState } from 'react';
import { Avatar, Box, Button, Typography } from '@mui/material';
import GroupIcon from '@mui/icons-material/Group';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const IMAGE_EXTENSION = /\.(jpe?g|png|gif|webp)$/i;
const IMAGE_LIMIT = 5 * 1024 * 1024;

const GroupAvatarPicker = ({ file, currentAvatar, onChange, disabled }) => {
  const inputRef = useRef(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!file) {
      setPreview('');
      return;
    }

    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handleFileChange = (event) => {
    const selectedFile = event.target.files?.[0];
    event.target.value = '';
    if (!selectedFile) return;

    const supported = selectedFile.type
      ? IMAGE_TYPES.includes(selectedFile.type)
      : IMAGE_EXTENSION.test(selectedFile.name);
    if (!supported || selectedFile.size === 0) {
      setError('Vui lòng chọn ảnh JPG, PNG, GIF hoặc WebP hợp lệ.');
      return;
    }
    if (selectedFile.size > IMAGE_LIMIT) {
      setError('Ảnh đại diện nhóm không được vượt quá 5 MB.');
      return;
    }

    setError('');
    onChange(selectedFile);
  };

  const handleDiscard = () => {
    onChange(null);
    setError('');
  };

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 2 }, mb: 2 }}>
      <Avatar
        src={(file && preview) || currentAvatar}
        alt={file ? 'Ảnh đại diện xem trước' : 'Ảnh đại diện nhóm'}
        sx={{ width: { xs: 56, sm: 72 }, height: { xs: 56, sm: 72 }, flexShrink: 0, bgcolor: 'primary.main' }}
      >
        <GroupIcon fontSize="large" />
      </Avatar>
      <Box sx={{ minWidth: 0 }}>
        <input
          hidden
          ref={inputRef}
          type="file"
          accept={IMAGE_TYPES.join(',')}
          onChange={handleFileChange}
          disabled={disabled}
        />
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          <Button size="small" variant="outlined" onClick={() => inputRef.current.click()} disabled={disabled}>
            Chọn ảnh từ máy
          </Button>
          {file && (
            <Button size="small" disabled={disabled} onClick={handleDiscard}>
              Bỏ ảnh đã chọn
            </Button>
          )}
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, overflowWrap: 'anywhere' }}>
          {file ? file.name : 'JPG, PNG, GIF hoặc WebP · Tối đa 5 MB'}
        </Typography>
        {error && (
          <Typography variant="body2" color="error" role="alert">
            {error}
          </Typography>
        )}
      </Box>
    </Box>
  );
};

export default GroupAvatarPicker;
