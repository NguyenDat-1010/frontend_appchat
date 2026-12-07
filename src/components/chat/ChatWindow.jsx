import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Typography, Avatar, AppBar, Toolbar, IconButton, Tooltip } from '@mui/material';
import GroupIcon from '@mui/icons-material/Group';
import SettingsIcon from '@mui/icons-material/Settings';
import MessageList from './MessageList';
import MessageInput from './MessageInput';
import OnlineBadge from '../common/OnlineBadge';
import { useChat } from '../../context/ChatContext';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { getConversationDisplay } from '../../utils/formatters';

const ChatWindow = () => {
  const navigate = useNavigate();
  const { currentConversation } = useChat();
  const { user } = useAuth();
  const { onlineUsers } = useSocket();

  if (!currentConversation) {
    return (
      <Box
        sx={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#f8f9fa',
          p: 3,
        }}
      >
        <Typography variant="h6" color="text.secondary">
          Chọn một cuộc trò chuyện để bắt đầu nhắn tin
        </Typography>
      </Box>
    );
  }

  const { name, avatar, isOnline, statusText } = getConversationDisplay(
    currentConversation,
    user?._id,
    onlineUsers
  );

  return (
    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Header cuộc trò chuyện */}
      <AppBar
        position="static"
        color="inherit"
        elevation={0}
        sx={{ borderBottom: '1px solid #e0e0e0', backgroundColor: '#ffffff' }}
      >
        <Toolbar sx={{ minHeight: '64px !important', px: 2 }}>
          {currentConversation.isGroup ? (
            <Avatar src={avatar} alt={name} sx={{ bgcolor: '#1976d2', mr: 2 }}>
              <GroupIcon />
            </Avatar>
          ) : (
            <Box sx={{ mr: 2, display: 'flex', alignItems: 'center' }}>
              <OnlineBadge isOnline={isOnline}>
                <Avatar src={avatar} alt={name}>
                  {name?.charAt(0).toUpperCase()}
                </Avatar>
              </OnlineBadge>
            </Box>
          )}

          <Box sx={{ flex: 1, overflow: 'hidden' }}>
            <Typography variant="subtitle1" fontWeight="bold" noWrap>
              {name}
            </Typography>
            <Typography
              variant="caption"
              sx={{
                color: isOnline ? '#2e7d32' : 'text.secondary',
                fontWeight: isOnline ? 600 : 400,
              }}
            >
              {statusText}
            </Typography>
          </Box>

          {/* Nút xem và cập nhật cài đặt nhóm chat */}
          {currentConversation.isGroup && (
            <Tooltip title="Cài đặt & Thông tin nhóm">
              <IconButton
                color="primary"
                onClick={() => navigate(`/group/${currentConversation._id}`)}
              >
                <SettingsIcon />
              </IconButton>
            </Tooltip>
          )}
        </Toolbar>
      </AppBar>

      {/* Khung hiển thị danh sách tin nhắn */}
      <MessageList key={currentConversation._id} />

      {/* Khung nhập tin nhắn và đính kèm */}
      <MessageInput />
    </Box>
  );
};

export default ChatWindow;
