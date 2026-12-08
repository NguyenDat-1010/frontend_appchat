import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  List,
  ListItem,
  ListItemAvatar,
  Avatar,
  ListItemText,
  Checkbox,
  Typography,
  CircularProgress,
  Box,
  Alert,
  Chip,
} from '@mui/material';
import GroupAddIcon from '@mui/icons-material/GroupAdd';
import GroupAvatarPicker from './GroupAvatarPicker';
import OnlineBadge from '../common/OnlineBadge';
import axiosClient from '../../api/axiosClient';
import { useChat } from '../../context/ChatContext';
import { useSocket } from '../../context/SocketContext';

const CreateGroupModal = ({ open, onClose }) => {
  const { createGroupConversation } = useChat();
  const { onlineUsers } = useSocket();
  const [groupName, setGroupName] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchTerm.trim()) return;

    setLoading(true);
    setError('');
    try {
      const res = await axiosClient.get(`/api/user?search=${encodeURIComponent(searchTerm.trim())}`);
      setSearchResults(res.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Lỗi khi tìm người dùng');
    } finally {
      setLoading(false);
    }
  };

  const toggleSelectUser = (user) => {
    const exists = selectedUsers.some((u) => u._id === user._id);
    if (exists) {
      setSelectedUsers(selectedUsers.filter((u) => u._id !== user._id));
    } else {
      setSelectedUsers([...selectedUsers, user]);
    }
  };

  const handleRemoveChip = (userId) => {
    setSelectedUsers(selectedUsers.filter((u) => u._id !== userId));
  };

  const handleCreate = async () => {
    if (!groupName.trim()) {
      setError('Vui lòng nhập tên nhóm');
      return;
    }

    // Backend yêu cầu nhóm ít nhất 3 người (gồm bạn và >= 2 thành viên khác)
    if (selectedUsers.length < 2) {
      setError('Nhóm cần ít nhất 2 thành viên khác (tổng cộng ít nhất 3 người)');
      return;
    }

    setSubmitting(true);
    setError('');

    const res = await createGroupConversation({
      name: groupName.trim(),
      participants: selectedUsers.map((u) => u._id),
      avatarFile,
    });

    setSubmitting(false);

    if (res.success) {
      handleClose();
    } else {
      setError(res.message);
    }
  };

  const handleClose = () => {
    setGroupName('');
    setAvatarFile(null);
    setSearchTerm('');
    setSearchResults([]);
    setSelectedUsers([]);
    setError('');
    onClose();
  };

  return (
    <Dialog open={open} onClose={submitting ? undefined : handleClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <GroupAddIcon color="primary" />
        Tạo Nhóm Chat Mới
      </DialogTitle>
      <DialogContent dividers>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <TextField
          autoFocus
          fullWidth
          label="Tên nhóm chat"
          margin="dense"
          value={groupName}
          onChange={(e) => setGroupName(e.target.value)}
          sx={{ mb: 2 }}
        />

        <GroupAvatarPicker file={avatarFile} onChange={setAvatarFile} disabled={submitting} />

        {selectedUsers.length > 0 && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mb: 2 }}>
            {selectedUsers.map((u) => (
              <Chip
                key={u._id}
                label={u.username}
                onDelete={() => handleRemoveChip(u._id)}
                avatar={<Avatar src={u.avatar}>{u.username?.charAt(0)}</Avatar>}
                color="primary"
                variant="outlined"
                sx={{ maxWidth: '100%' }}
              />
            ))}
          </Box>
        )}

        <Box component="form" onSubmit={handleSearch} sx={{ mb: 2, display: 'flex', gap: 1 }}>
          <TextField
            fullWidth
            size="small"
            placeholder="Tìm người dùng để thêm vào nhóm..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <Button variant="contained" type="submit" disabled={loading}>
            Tìm
          </Button>
        </Box>

        {loading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
            <CircularProgress size={24} />
          </Box>
        )}

        <List sx={{ maxHeight: 200, overflowY: 'auto' }}>
          {searchResults.map((u) => {
            const isChecked = selectedUsers.some((sel) => sel._id === u._id);
            const isUserOnline = onlineUsers.some((id) => id?.toString() === u._id?.toString());
            return (
              <ListItem
                button
                key={u._id}
                onClick={() => toggleSelectUser(u)}
                secondaryAction={
                  <Checkbox edge="end" checked={isChecked} onChange={() => toggleSelectUser(u)} />
                }
              >
                <ListItemAvatar>
                  <OnlineBadge isOnline={isUserOnline}>
                    <Avatar src={u.avatar}>{u.username?.charAt(0).toUpperCase()}</Avatar>
                  </OnlineBadge>
                </ListItemAvatar>
                <ListItemText
                  primary={u.username}
                  secondary={
                    <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 0.5 }}>
                      <Typography variant="caption" color="text.secondary">
                        {u.email}
                      </Typography>
                      {isUserOnline && (
                        <Typography variant="caption" sx={{ color: '#2e7d32', fontWeight: 600 }}>
                          • Online
                        </Typography>
                      )}
                    </Box>
                  }
                />
              </ListItem>
            );
          })}
        </List>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={submitting}>
          Hủy
        </Button>
        <Button
          onClick={handleCreate}
          variant="contained"
          disabled={submitting || !groupName.trim() || selectedUsers.length < 2}
        >
          {submitting ? <CircularProgress size={22} color="inherit" /> : 'Tạo nhóm'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default CreateGroupModal;
