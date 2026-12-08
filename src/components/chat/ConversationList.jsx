import React, { useState } from 'react';
import { List, Box, TextField, InputAdornment, Typography, CircularProgress } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import ConversationItem from './ConversationItem';
import { useChat } from '../../context/ChatContext';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { getConversationDisplay } from '../../utils/formatters';

const ConversationList = () => {
  const { conversations, currentConversation, selectConversation, loadingConversations } = useChat();
  const { user } = useAuth();
  const { onlineUsers } = useSocket();
  const [filterText, setFilterText] = useState('');

  // Lọc cuộc trò chuyện theo tên hiển thị
  const filteredConversations = conversations.filter((c) => {
    const { name } = getConversationDisplay(c, user?._id, onlineUsers);
    return name.toLowerCase().includes(filterText.toLowerCase());
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Ô tìm kiếm nhanh trong danh sách hội thoại */}
      <Box sx={{ p: 1.5, flexShrink: 0, borderBottom: '1px solid #e0e0e0' }}>
        <TextField
          fullWidth
          size="small"
          placeholder="Tìm cuộc trò chuyện..."
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" color="action" />
              </InputAdornment>
            ),
          }}
        />
      </Box>

      {/* Danh sách các cuộc trò chuyện */}
      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehaviorY: 'contain' }}>
        {loadingConversations ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={30} />
          </Box>
        ) : filteredConversations.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 5, px: 2 }}>
            <Typography variant="body2" color="text.secondary">
              {filterText ? 'Không tìm thấy kết quả phù hợp' : 'Chưa có cuộc trò chuyện nào'}
            </Typography>
          </Box>
        ) : (
          <List disablePadding>
            {filteredConversations.map((conv) => (
              <ConversationItem
                key={conv._id}
                conversation={conv}
                isSelected={currentConversation?._id === conv._id}
                onClick={() => selectConversation(conv)}
                currentUserId={user?._id}
                onlineUsers={onlineUsers}
              />
            ))}
          </List>
        )}
      </Box>
    </Box>
  );
};

export default ConversationList;
