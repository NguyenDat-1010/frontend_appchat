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
  Typography,
  CircularProgress,
  Box,
  Alert,
} from '@mui/material';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import OnlineBadge from '../common/OnlineBadge';
import axiosClient from '../../api/axiosClient';
import { useChat } from '../../context/ChatContext';
import { useSocket } from '../../context/SocketContext';

const CreateConversationModal = ({ open, onClose }) => {
  const { createDirectConversation } = useChat();
  const { onlineUsers } = useSocket();
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchTerm.trim()) return;

    setLoading(true);
    setError('');
    try {
      // Backend: GET /api/user?search=...
      const res = await axiosClient.get(`/api/user?search=${encodeURIComponent(searchTerm.trim())}`);
      setSearchResults(res.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Lỗi khi tìm kiếm người dùng');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectUser = async (userId) => {
    setLoading(true);
    setError('');
    const res = await createDirectConversation(userId);
    setLoading(false);
    if (res.success) {
      handleClose();
    } else {
      setError(res.message);
    }
  };

  const handleClose = () => {
    setSearchTerm('');
    setSearchResults([]);
    setError('');
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <PersonAddIcon color="primary" />
        Bắt đầu cuộc trò chuyện mới
      </DialogTitle>
      <DialogContent dividers>
        <Box component="form" onSubmit={handleSearch} sx={{ mb: 2, display: 'flex', gap: 1 }}>
          <TextField
            autoFocus
            fullWidth
            size="small"
            placeholder="Tìm theo username hoặc email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <Button variant="contained" type="submit" disabled={loading}>
            Tìm
          </Button>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {loading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
            <CircularProgress size={28} />
          </Box>
        )}

        <List sx={{ maxHeight: 250, overflowY: 'auto' }}>
          {searchResults.map((u) => {
            const isUserOnline = onlineUsers.some((id) => id?.toString() === u._id?.toString());
            return (
              <ListItem
                button
                key={u._id}
                onClick={() => handleSelectUser(u._id)}
                sx={{ borderRadius: 1, '&:hover': { backgroundColor: 'action.hover' } }}
              >
                <ListItemAvatar>
                  <OnlineBadge isOnline={isUserOnline}>
                    <Avatar src={u.avatar} alt={u.username}>
                      {u.username?.charAt(0).toUpperCase()}
                    </Avatar>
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
                  primaryTypographyProps={{ fontWeight: 500 }}
                />
              </ListItem>
            );
          })}
          {!loading && searchResults.length === 0 && searchTerm && (
            <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 2 }}>
              Không tìm thấy người dùng nào
            </Typography>
          )}
        </List>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose}>Đóng</Button>
      </DialogActions>
    </Dialog>
  );
};

export default CreateConversationModal;
