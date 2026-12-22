import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Typography, Avatar, AvatarGroup, AppBar, Toolbar, IconButton, Tooltip } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import GroupIcon from '@mui/icons-material/Group';
import SearchIcon from '@mui/icons-material/Search';
import Call from '@mui/icons-material/Call';
import Videocam from '@mui/icons-material/Videocam';
import { useCall } from '../../context/CallContext';
import SettingsIcon from '@mui/icons-material/Settings';
import MessageList from './MessageList';
import MessageInput from './MessageInput';
import MessageSearch from './MessageSearch';
import MessageSearchContext from './MessageSearchContext';
import OnlineBadge from '../common/OnlineBadge';
import { useChat } from '../../context/ChatContext';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { getConversationDisplay } from '../../utils/formatters';

const TypingIndicator = ({ conversation }) => {
  const { _id: conversationId, participants } = conversation;
  const { readyConnection } = useSocket();
  const [typingIds, setTypingIds] = useState([]);

  useEffect(() => {
    setTypingIds([]);
    if (!readyConnection) return;
    const active = new Map();
    const refresh = () => {
      const ids = Array.from(active.values(), (entry) => entry.userId);
      setTypingIds([...new Set(ids)]);
    };
    const remove = (id) => {
      if (active.delete(id)) refresh();
    };
    const onTyping = ({ conversationId: room, socketId, userId, isTyping }) => {
      if (room !== conversationId) return;
      clearTimeout(active.get(socketId)?.timer);
      if (!isTyping) return remove(socketId);
      const timer = setTimeout(() => remove(socketId), 6500);
      active.set(socketId, { userId, timer });
      refresh();
    };
    readyConnection.socket.on('message:typing', onTyping);
    return () => {
      readyConnection.socket.off('message:typing', onTyping);
      active.forEach(({ timer }) => clearTimeout(timer));
    };
  }, [conversationId, readyConnection]);

  if (!typingIds.length) return null;

  return (
    <Box role="status" aria-label="Đang nhập" sx={{ display: 'flex', alignItems: 'center', gap: 1, px: { xs: 0, md: 2 } }}>
      <AvatarGroup max={4} sx={{ '& .MuiAvatar-root': { width: 32, height: 32, border: 0, fontSize: 16 } }}>
        {typingIds.map((id) => {
          const member = participants?.find((p) => (p._id || p.id) === id);
          const name = member?.username || 'Người dùng';
          return (
            <Avatar key={id} src={member?.avatar} alt={name}>
              {name.charAt(0).toUpperCase()}
            </Avatar>
          );
        })}
      </AvatarGroup>
      <Box sx={{
        display: 'flex', alignItems: 'center', gap: '4px', width: 'fit-content',
        bgcolor: 'grey.200', borderRadius: 4, px: 1.5, height: 24,
        '@keyframes typingBounce': { '30%': { transform: 'translateY(-4px)' }, '60%': { transform: 'none' } },
        '& span': {
          width: 6, height: 6, borderRadius: '50%', bgcolor: 'grey.600',
          '@media (prefers-reduced-motion: no-preference)': { animation: 'typingBounce 1.2s infinite' },
        },
      }}>
        {[0, 1, 2].map((i) => <span key={i} style={{ animationDelay: `${i * 150}ms` }} />)}
      </Box>
    </Box>
  );
};

const ChatWindow = () => {
  const { currentConversation, selectConversation } = useChat();
  const [drafts, setDrafts] = useState({});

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

  const conversationId = currentConversation._id;
  return (
    <ConversationWindow
      key={conversationId}
      conversation={currentConversation}
      onBack={() => selectConversation(null)}
      draft={drafts[conversationId]}
      updateDraft={(update) => setDrafts((previous) => ({
        ...previous,
        [conversationId]: update(previous[conversationId]),
      }))}
    />
  );
};

const ConversationWindow = ({ conversation, draft, updateDraft, onBack }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { onlineUsers } = useSocket();
  const { available, start } = useCall();
  const [searchOpen, setSearchOpen] = useState(false);
  const [messageId, setMessageId] = useState(null);
  const { name, avatar, isOnline, statusText } = getConversationDisplay(
    conversation,
    user?._id,
    onlineUsers
  );

  const openResult = (id) => {
    setMessageId(id);
    setSearchOpen(false);
  };

  return (
    <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Header cuộc trò chuyện */}
      <AppBar
        position="static"
        color="inherit"
        elevation={0}
        sx={{ flexShrink: 0, borderBottom: '1px solid #e0e0e0', backgroundColor: '#ffffff' }}
      >
        <Toolbar
          disableGutters
          sx={{
            minHeight: { xs: 56, sm: 56, md: 64 },
            px: { xs: 0.5, md: 2 },
            '& .MuiIconButton-root': { minWidth: { xs: 44, md: 'auto' }, minHeight: { xs: 44, md: 'auto' } },
          }}
        >
          <IconButton
            aria-label="Quay lại danh sách hội thoại"
            onClick={onBack}
            sx={{ display: { xs: 'inline-flex', md: 'none' }, flexShrink: 0 }}
          >
            <ArrowBackIcon />
          </IconButton>
          {conversation.isGroup ? (
            <Avatar src={avatar} alt={name} sx={{ bgcolor: '#1976d2', mr: { xs: 1, md: 2 } }}>
              <GroupIcon />
            </Avatar>
          ) : (
            <Box sx={{ mr: { xs: 1, md: 2 }, display: 'flex', alignItems: 'center', flexShrink: 0 }}>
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
              display="block"
              noWrap
              sx={{
                color: isOnline ? '#2e7d32' : 'text.secondary',
                fontWeight: isOnline ? 600 : 400,
              }}
            >
              {statusText}
            </Typography>
          </Box>

          {!conversation.isGroup && <>
            <Tooltip title="Gọi thoại">
              <span><IconButton aria-label="Gọi thoại" disabled={!available} color="primary"
                onClick={() => start({ _id: conversation._id, name, avatar }, 'audio')}>
                <Call />
              </IconButton></span>
            </Tooltip>
            <Tooltip title="Gọi video">
              <span><IconButton aria-label="Gọi video" disabled={!available} color="primary"
                onClick={() => start({ _id: conversation._id, name, avatar }, 'video')}>
                <Videocam />
              </IconButton></span>
            </Tooltip>
          </>}
          <Tooltip title="Tìm tin nhắn">
            <IconButton
              aria-label="Tìm tin nhắn"
              aria-expanded={searchOpen}
              onClick={() => setSearchOpen((open) => !open)}
            >
              <SearchIcon />
            </IconButton>
          </Tooltip>
          {conversation.isGroup && (
            <Tooltip title="Cài đặt & Thông tin nhóm">
              <IconButton
                aria-label="Cài đặt nhóm"
                color="primary"
                onClick={() => navigate(`/group/${conversation._id}`)}
              >
                <SettingsIcon />
              </IconButton>
            </Tooltip>
          )}
        </Toolbar>
      </AppBar>

      <MessageSearch conversationId={conversation._id} open={searchOpen} onSelect={openResult} />
      {messageId ? (
        <MessageSearchContext
          key={messageId}
          conversation={conversation}
          messageId={messageId}
          currentUserId={user?._id}
          onClose={() => setMessageId(null)}
        />
      ) : (
        <>
          <MessageList>
            <TypingIndicator conversation={conversation} />
          </MessageList>
          <MessageInput draft={draft} updateDraft={updateDraft} />
        </>
      )}
    </Box>
  );
};

export default ChatWindow;
