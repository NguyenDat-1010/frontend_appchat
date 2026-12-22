import React from 'react';
import { Box, Typography, Avatar, Paper } from '@mui/material';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import Call from '@mui/icons-material/Call';
import Videocam from '@mui/icons-material/Videocam';
import CallMissed from '@mui/icons-material/CallMissed';
import InsertDriveFileIcon from '@mui/icons-material/InsertDriveFile';
import { formatTime } from '../../utils/formatters';

const MessageItem = ({ message, isOwn, isGroup }) => {
  const senderName = message.sender?.username || 'Người dùng';
  const senderAvatar = message.sender?.avatar;
  const time = formatTime(message.createdAt);
  const isRead = message.readBy && message.readBy.length > 1;

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: isOwn ? 'row-reverse' : 'row',
        alignItems: 'flex-end',
        mb: 2,
        px: { xs: 0, md: 2 },
      }}
    >
      {/* Avatar người gửi (chỉ hiển thị khi không phải tin của mình) */}
      {!isOwn && (
        <Avatar
          src={senderAvatar}
          alt={senderName}
          sx={{ width: 32, height: 32, mr: 1, mb: 0.5, flexShrink: 0 }}
        >
          {senderName.charAt(0).toUpperCase()}
        </Avatar>
      )}

      <Box
        sx={{
          maxWidth: { xs: isOwn ? '88%' : 'calc(100% - 40px)', md: '65%' },
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: isOwn ? 'flex-end' : 'flex-start',
        }}
      >
        {/* Tên người gửi nếu là nhóm và là tin nhắn của người khác */}
        {isGroup && !isOwn && (
          <Typography variant="caption" color="text.secondary" sx={{ ml: 1, mb: 0.3, fontWeight: 500, overflowWrap: 'anywhere' }}>
            {senderName}
          </Typography>
        )}

        <Paper
          elevation={1}
          sx={{
            p: { xs: 1.25, md: 1.5 },
            maxWidth: '100%',
            borderRadius: isOwn ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
            backgroundColor: isOwn ? '#1976d2' : '#ffffff',
            color: isOwn ? '#ffffff' : 'text.primary',
            overflowWrap: 'anywhere',
          }}
        >
          {/* Nội dung văn bản */}
          {message.type === 'call' ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              {message.call?.status === 'missed' ? <CallMissed color={isOwn ? 'inherit' : 'error'} />
                : message.call?.mode === 'video' ? <Videocam /> : <Call />}
              <Typography variant="body2" fontWeight={600}>{message.content}</Typography>
            </Box>
          ) : message.content && (
            <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap', fontSize: '0.925rem' }}>
              {message.content}
            </Typography>
          )}

          {/* Danh sách tệp đính kèm (ảnh hoặc file) */}
          {message.attachments && message.attachments.length > 0 && (
            <Box sx={{ mt: message.content ? 1 : 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
              {message.attachments.map((att, idx) => {
                const isImg =
                  att.resourceType === 'image' ||
                  /\.(jpg|jpeg|png|gif|webp)$/i.test(att.url || att.fileName || '');

                if (isImg) {
                  return (
                    <Box
                      key={idx}
                      component="a"
                      href={att.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      sx={{ display: 'block', borderRadius: 1, overflow: 'hidden' }}
                    >
                      <Box
                        component="img"
                        src={att.url}
                        alt={att.fileName || 'Ảnh'}
                        sx={{
                          maxHeight: 220,
                          maxWidth: '100%',
                          objectFit: 'cover',
                          borderRadius: 1,
                        }}
                      />
                    </Box>
                  );
                }

                // File tài liệu
                return (
                  <Box
                    key={idx}
                    component="a"
                    href={att.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1,
                      p: 1,
                      backgroundColor: isOwn ? 'rgba(255,255,255,0.15)' : '#f0f2f5',
                      borderRadius: 1,
                      color: isOwn ? '#ffffff' : 'primary.main',
                      textDecoration: 'none',
                    }}
                  >
                    <InsertDriveFileIcon fontSize="small" sx={{ flexShrink: 0 }} />
                    <Typography variant="body2" noWrap sx={{ minWidth: 0, maxWidth: 180 }}>
                      {att.fileName || 'Tải tệp tin'}
                    </Typography>
                  </Box>
                );
              })}
            </Box>
          )}
        </Paper>

        {/* Thời gian và icon đã đọc */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 0.5,
            mt: 0.3,
            px: 0.5,
          }}
        >
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
            {time}
          </Typography>
          {isOwn && (
            <DoneAllIcon
              sx={{
                fontSize: 14,
                color: isRead ? '#1976d2' : 'text.disabled',
              }}
            />
          )}
        </Box>
      </Box>
    </Box>
  );
};

export default MessageItem;
