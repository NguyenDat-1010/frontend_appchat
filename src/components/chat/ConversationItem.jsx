import React from 'react';
import {
  ListItem,
  ListItemAvatar,
  ListItemText,
  Avatar,
  Badge,
  Typography,
  Box,
} from '@mui/material';
import GroupIcon from '@mui/icons-material/Group';
import OnlineBadge from '../common/OnlineBadge';
import { getConversationDisplay, formatTime } from '../../utils/formatters';

const ConversationItem = ({ conversation, isSelected, onClick, currentUserId, onlineUsers }) => {
  const { name, avatar, isOnline } = getConversationDisplay(
    conversation,
    currentUserId,
    onlineUsers
  );

  const lastMessage = conversation.lastMessage;
  const lastContent = lastMessage?.content || (lastMessage?.attachments?.length ? '[Tệp đính kèm]' : '');
  const lastTime = formatTime(lastMessage?.createdAt || conversation.updatedAt);
  const unreadCount = conversation.unreadCount || 0;

  return (
    <ListItem
      button
      onClick={onClick}
      sx={{
        backgroundColor: isSelected ? 'action.selected' : 'transparent',
        borderLeft: isSelected ? '4px solid #1976d2' : '4px solid transparent',
        '&:hover': {
          backgroundColor: isSelected ? 'action.selected' : 'action.hover',
        },
        px: 2,
        py: 1.5,
        transition: 'all 0.15s ease',
      }}
    >
      <ListItemAvatar>
        {conversation.isGroup ? (
          <Avatar src={avatar} alt={name} sx={{ bgcolor: '#1976d2' }}>
            <GroupIcon />
          </Avatar>
        ) : (
          <OnlineBadge isOnline={isOnline}>
            <Avatar src={avatar} alt={name}>
              {name?.charAt(0).toUpperCase()}
            </Avatar>
          </OnlineBadge>
        )}
      </ListItemAvatar>

      <ListItemText
        sx={{ minWidth: 0 }}
        primary={
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 1 }}>
            <Typography
              variant="subtitle2"
              noWrap
              sx={{ fontWeight: unreadCount > 0 ? 700 : 500, minWidth: 0 }}
            >
              {name}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.75rem', flexShrink: 0 }}>
              {lastTime}
            </Typography>
          </Box>
        }
        secondary={
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 0.5, pr: unreadCount > 0 ? 1.5 : 0 }}>
            <Typography
              variant="body2"
              noWrap
              sx={{
                color: unreadCount > 0 ? 'text.primary' : 'text.secondary',
                fontWeight: unreadCount > 0 ? 600 : 400,
                minWidth: 0,
                fontSize: '0.825rem',
              }}
            >
              {lastContent || 'Chưa có tin nhắn'}
            </Typography>
            {unreadCount > 0 && (
              <Badge
                badgeContent={unreadCount}
                color="error"
                sx={{ ml: 2, flexShrink: 0, '& .MuiBadge-badge': { fontSize: '0.7rem', height: 18, minWidth: 18 } }}
              />
            )}
          </Box>
        }
      />
    </ListItem>
  );
};

export default ConversationItem;
