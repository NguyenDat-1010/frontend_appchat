import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Container,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  Avatar,
  IconButton,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Divider,
  Alert,
  CircularProgress,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Checkbox,
  Tooltip,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import GroupIcon from '@mui/icons-material/Group';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import ExitToAppIcon from '@mui/icons-material/ExitToApp';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import SaveIcon from '@mui/icons-material/Save';
import OnlineBadge from '../components/common/OnlineBadge';
import axiosClient from '../api/axiosClient';
import { useChat } from '../context/ChatContext';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

const GroupSettingsPage = () => {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { onlineUsers, socket } = useSocket();
  const { conversations, updateGroupInfo, addGroupMembers, removeGroupMember } = useChat();

  const [conversation, setConversation] = useState(null);
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Dialog thêm thành viên
  const [openAddDialog, setOpenAddDialog] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [searching, setSearching] = useState(false);

  // Lấy dữ liệu hội thoại nhóm từ conversations state hoặc API
  useEffect(() => {
    const found = conversations.find((c) => c._id === conversationId && c.isGroup);
    if (found) {
      setConversation(found);
      setName(found.name || '');
      setAvatar(found.avatar || '');
      setLoading(false);
    } else {
      // Nếu chưa có trong cache, fetch lại danh sách hội thoại
      axiosClient
        .get('/api/conversation')
        .then((res) => {
          const list = res.data?.data || [];
          const current = list.find((c) => c._id === conversationId && c.isGroup);
          if (current) {
            setConversation(current);
            setName(current.name || '');
            setAvatar(current.avatar || '');
          } else {
            setError('Không tìm thấy thông tin nhóm chat');
          }
        })
        .catch((err) => {
          setError(err.response?.data?.message || 'Lỗi khi tải thông tin nhóm');
        })
        .finally(() => setLoading(false));
    }
  }, [conversationId, conversations]);

  // Lắng nghe socket realtime khi có thay đổi nhóm
  useEffect(() => {
    if (!socket) return;

    const handleGroupUpdated = (updatedConv) => {
      if (updatedConv._id === conversationId) {
        setConversation((prev) => ({ ...prev, ...updatedConv }));
        setName(updatedConv.name || '');
        setAvatar(updatedConv.avatar || '');
      }
    };

    const handleMemberAdd = ({ conversationId: id, conversation: updatedConv }) => {
      if (id === conversationId) {
        setConversation((prev) => ({ ...prev, ...updatedConv }));
      }
    };

    const handleMemberRemoved = ({ conversationId: id, conversation: updatedConv }) => {
      if (id === conversationId) {
        setConversation((prev) => ({ ...prev, ...updatedConv }));
      }
    };

    const handleLeft = ({ conversationId: id }) => {
      if (id === conversationId) {
        navigate('/');
      }
    };

    socket.on('group:updated', handleGroupUpdated);
    socket.on('group:member_add', handleMemberAdd);
    socket.on('group:member_removed', handleMemberRemoved);
    socket.on('group:left', handleLeft);

    // QUAN TRỌNG: Cleanup socket listeners
    return () => {
      socket.off('group:updated', handleGroupUpdated);
      socket.off('group:member_add', handleMemberAdd);
      socket.off('group:member_removed', handleMemberRemoved);
      socket.off('group:left', handleLeft);
    };
  }, [socket, conversationId, navigate]);

  // Kiểm tra người dùng hiện tại có phải là Admin hay không
  const adminId =
    typeof conversation?.admin === 'object' ? conversation?.admin?._id : conversation?.admin;
  const isAdmin = adminId?.toString() === user?._id?.toString();

  // Xử lý lưu thông tin tên & avatar nhóm
  const handleSaveInfo = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Tên nhóm không được để trống');
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');

    const res = await updateGroupInfo(conversationId, {
      name: name.trim(),
      avatar: avatar.trim(),
    });

    setSaving(false);
    if (res.success) {
      setSuccess('Cập nhật thông tin nhóm thành công!');
      setTimeout(() => setSuccess(''), 3000);
    } else {
      setError(res.message);
    }
  };

  // Tìm kiếm người dùng để thêm vào nhóm
  const handleSearchUsers = async (e) => {
    e?.preventDefault();
    if (!searchTerm.trim()) return;

    setSearching(true);
    try {
      const res = await axiosClient.get(`/api/user?search=${encodeURIComponent(searchTerm.trim())}`);
      const list = res.data?.data || [];
      // Lọc bỏ những user đã ở trong nhóm
      const existingMemberIds = new Set(
        (conversation?.participants || []).map((p) => (typeof p === 'object' ? p._id : p))
      );
      setSearchResults(list.filter((u) => !existingMemberIds.has(u._id)));
    } catch (err) {
      console.error(err);
    } finally {
      setSearching(false);
    }
  };

  const toggleSelectUser = (id) => {
    setSelectedUserIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Thêm thành viên mới vào nhóm
  const handleAddMembers = async () => {
    if (selectedUserIds.length === 0) return;
    setSaving(true);
    setError('');
    const res = await addGroupMembers(conversationId, selectedUserIds);
    setSaving(false);
    if (res.success) {
      setOpenAddDialog(false);
      setSelectedUserIds([]);
      setSearchTerm('');
      setSearchResults([]);
      setSuccess('Thêm thành viên thành công!');
      setTimeout(() => setSuccess(''), 3000);
    } else {
      setError(res.message);
    }
  };

  // Xóa thành viên khỏi nhóm (chỉ dành cho Admin)
  const handleKickMember = async (userIdToRemove) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa thành viên này khỏi nhóm?')) return;
    setError('');
    const res = await removeGroupMember(conversationId, userIdToRemove);
    if (res.success) {
      setSuccess('Đã xóa thành viên khỏi nhóm');
      setTimeout(() => setSuccess(''), 3000);
    } else {
      setError(res.message);
    }
  };

  // Tự rời khỏi nhóm
  const handleLeaveGroup = async () => {
    if (!window.confirm('Bạn có chắc chắn muốn rời khỏi nhóm chat này?')) return;
    const res = await removeGroupMember(conversationId, user?._id);
    if (res.success) {
      navigate('/');
    } else {
      setError(res.message);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ minHeight: '100vh', backgroundColor: '#f0f2f5', py: 4 }}>
      <Container maxWidth="md">
        {/* Header với nút quay lại */}
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
          <IconButton onClick={() => navigate('/')} sx={{ mr: 1, backgroundColor: '#ffffff' }}>
            <ArrowBackIcon />
          </IconButton>
          <Typography variant="h5" fontWeight="bold">
            Cài Đặt Nhóm Chat
          </Typography>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        {success && (
          <Alert severity="success" sx={{ mb: 2 }}>
            {success}
          </Alert>
        )}

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* Card 1: Chỉnh sửa Avatar và Tên nhóm */}
          <Card sx={{ borderRadius: 2, boxShadow: 2 }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" fontWeight="bold" gutterBottom>
                Thông tin chung
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                Thay đổi ảnh đại diện và tên nhóm của bạn
              </Typography>

              <Box component="form" onSubmit={handleSaveInfo}>
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    alignItems: 'center',
                    gap: 3,
                    mb: 3,
                  }}
                >
                  {/* Xem trước Avatar */}
                  <Avatar
                    src={avatar}
                    alt={name}
                    sx={{ width: 90, height: 90, bgcolor: '#1976d2', boxShadow: 2 }}
                  >
                    <GroupIcon sx={{ fontSize: 45 }} />
                  </Avatar>

                  <Box sx={{ flex: 1, width: '100%' }}>
                    <TextField
                      fullWidth
                      label="URL Ảnh đại diện nhóm"
                      placeholder="https://example.com/avatar.jpg"
                      size="small"
                      value={avatar}
                      onChange={(e) => setAvatar(e.target.value)}
                      sx={{ mb: 2 }}
                    />
                    <TextField
                      fullWidth
                      required
                      label="Tên nhóm chat"
                      size="small"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <Button
                    type="submit"
                    variant="contained"
                    startIcon={saving ? <CircularProgress size={18} color="inherit" /> : <SaveIcon />}
                    disabled={saving || !name.trim()}
                  >
                    {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
                  </Button>
                </Box>
              </Box>
            </CardContent>
          </Card>

          {/* Card 2: Danh sách thành viên */}
          <Card sx={{ borderRadius: 2, boxShadow: 2 }}>
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Box>
                  <Typography variant="h6" fontWeight="bold">
                    Thành viên nhóm ({conversation?.participants?.length || 0})
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Quản lý các thành viên trong cuộc trò chuyện
                  </Typography>
                </Box>

                <Button
                  variant="outlined"
                  startIcon={<PersonAddIcon />}
                  onClick={() => setOpenAddDialog(true)}
                  size="small"
                >
                  Thêm thành viên
                </Button>
              </Box>

              <Divider sx={{ my: 1.5 }} />

              <List disablePadding>
                {conversation?.participants?.map((member) => {
                  const mId = typeof member === 'object' ? member._id : member;
                  const mName = typeof member === 'object' ? member.username : 'Người dùng';
                  const mEmail = typeof member === 'object' ? member.email : '';
                  const mAvatar = typeof member === 'object' ? member.avatar : '';
                  const isMemberAdmin = mId?.toString() === adminId?.toString();
                  const isSelf = mId?.toString() === user?._id?.toString();
                  const isOnline = onlineUsers.some((uid) => uid?.toString() === mId?.toString());

                  return (
                    <ListItem
                      key={mId}
                      sx={{
                        px: 1,
                        py: 1,
                        borderRadius: 1,
                        '&:hover': { backgroundColor: 'action.hover' },
                      }}
                    >
                      <ListItemAvatar>
                        <OnlineBadge isOnline={isOnline}>
                          <Avatar src={mAvatar} alt={mName}>
                            {mName?.charAt(0).toUpperCase()}
                          </Avatar>
                        </OnlineBadge>
                      </ListItemAvatar>

                      <ListItemText
                        primary={
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Typography variant="subtitle2" fontWeight="bold">
                              {mName} {isSelf && '(Bạn)'}
                            </Typography>
                            {isMemberAdmin && (
                              <Chip
                                icon={<AdminPanelSettingsIcon sx={{ fontSize: '14px !important' }} />}
                                label="Trưởng nhóm"
                                size="small"
                                color="primary"
                                variant="outlined"
                                sx={{ height: 20, fontSize: '0.7rem' }}
                              />
                            )}
                          </Box>
                        }
                        secondary={
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Typography variant="caption" color="text.secondary">
                              {mEmail}
                            </Typography>
                            <Typography
                              variant="caption"
                              sx={{
                                color: isOnline ? '#2e7d32' : 'text.disabled',
                                fontWeight: 500,
                              }}
                            >
                              • {isOnline ? 'Online' : 'Offline'}
                            </Typography>
                          </Box>
                        }
                      />

                      {/* Nút xóa thành viên (chỉ Admin mới được kick người khác) */}
                      {isAdmin && !isSelf && (
                        <Tooltip title="Xóa khỏi nhóm">
                          <IconButton
                            color="error"
                            size="small"
                            onClick={() => handleKickMember(mId)}
                          >
                            <DeleteOutlineIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                    </ListItem>
                  );
                })}
              </List>

              <Divider sx={{ my: 2 }} />

              {/* Nút rời khỏi nhóm */}
              <Box sx={{ display: 'flex', justifyContent: 'flex-start' }}>
                <Button
                  variant="outlined"
                  color="error"
                  startIcon={<ExitToAppIcon />}
                  onClick={handleLeaveGroup}
                >
                  Rời khỏi nhóm
                </Button>
              </Box>
            </CardContent>
          </Card>
        </Box>

        {/* Modal Thêm thành viên */}
        <Dialog open={openAddDialog} onClose={() => setOpenAddDialog(false)} fullWidth maxWidth="xs">
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <PersonAddIcon color="primary" />
            Thêm thành viên vào nhóm
          </DialogTitle>
          <DialogContent dividers>
            <Box component="form" onSubmit={handleSearchUsers} sx={{ mb: 2, display: 'flex', gap: 1 }}>
              <TextField
                autoFocus
                fullWidth
                size="small"
                placeholder="Tìm username hoặc email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <Button variant="contained" type="submit" disabled={searching}>
                Tìm
              </Button>
            </Box>

            {searching && (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
                <CircularProgress size={24} />
              </Box>
            )}

            <List sx={{ maxHeight: 220, overflowY: 'auto' }}>
              {searchResults.map((u) => {
                const isUserOnline = onlineUsers.some((uid) => uid?.toString() === u._id?.toString());
                return (
                  <ListItem
                    button
                    key={u._id}
                    onClick={() => toggleSelectUser(u._id)}
                    secondaryAction={
                      <Checkbox
                        edge="end"
                        checked={selectedUserIds.includes(u._id)}
                        onChange={() => toggleSelectUser(u._id)}
                      />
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
                        <Typography variant="caption" sx={{ color: isUserOnline ? '#2e7d32' : 'text.secondary' }}>
                          {u.email} {isUserOnline && '• Online'}
                        </Typography>
                      }
                    />
                  </ListItem>
                );
              })}
              {!searching && searchResults.length === 0 && searchTerm && (
                <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 2 }}>
                  Không tìm thấy người dùng phù hợp
                </Typography>
              )}
            </List>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpenAddDialog(false)}>Hủy</Button>
            <Button
              variant="contained"
              onClick={handleAddMembers}
              disabled={selectedUserIds.length === 0 || saving}
            >
              Thêm ({selectedUserIds.length})
            </Button>
          </DialogActions>
        </Dialog>
      </Container>
    </Box>
  );
};

export default GroupSettingsPage;
