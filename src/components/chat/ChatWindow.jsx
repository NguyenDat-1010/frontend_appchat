import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Typography, Avatar, AppBar, Toolbar, IconButton, Tooltip } from '@mui/material';
import GroupIcon from '@mui/icons-material/Group';
import SearchIcon from '@mui/icons-material/Search';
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

const ChatWindow = () => {
  const { currentConversation } = useChat();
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
      draft={drafts[conversationId]}
      updateDraft={(update) => setDrafts((previous) => ({
        ...previous,
        [conversationId]: update(previous[conversationId]),
      }))}
    />
  );
};

const ConversationWindow = ({ conversation, draft, updateDraft }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { onlineUsers } = useSocket();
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
    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Header cuộc trò chuyện */}
      <AppBar
        position="static"
        color="inherit"
        elevation={0}
        sx={{ borderBottom: '1px solid #e0e0e0', backgroundColor: '#ffffff' }}
      >
        <Toolbar sx={{ minHeight: '64px !important', px: 2 }}>
          {conversation.isGroup ? (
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
          <MessageList />
          <MessageInput draft={draft} updateDraft={updateDraft} />
        </>
      )}
    </Box>
  );
};

export default ChatWindow;
