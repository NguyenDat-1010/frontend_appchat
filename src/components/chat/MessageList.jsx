import React, { useLayoutEffect, useRef } from 'react';
import { Box, CircularProgress, Typography } from '@mui/material';
import MessageItem from './MessageItem';
import { useChat } from '../../context/ChatContext';
import { useAuth } from '../../context/AuthContext';

const MessageList = ({ children }) => {
  const {
    messages,
    loadingMessages,
    loadingOlderMessages,
    hasMoreMessages,
    loadMoreMessages,
    currentConversation,
  } = useChat();
  const { user } = useAuth();

  const containerRef = useRef(null);
  const contentRef = useRef(null);
  const bottomOffsetRef = useRef(0);
  const lastScrollTopRef = useRef(0);
  const initialScrollRef = useRef(true);
  const atBottomRef = useRef(true);
  const olderScrollPositionRef = useRef(null);
  const latestMessageId = messages[messages.length - 1]?._id;

  const handleScroll = () => {
    const container = containerRef.current;
    const { scrollTop, scrollHeight, clientHeight } = container;
    const scrollingUp = scrollTop < lastScrollTopRef.current;
    lastScrollTopRef.current = scrollTop;
    atBottomRef.current = scrollHeight - clientHeight - scrollTop <= 2;

    if (
      scrollingUp &&
      scrollTop <= 60 &&
      !atBottomRef.current &&
      hasMoreMessages &&
      !loadingMessages &&
      !loadingOlderMessages &&
      !initialScrollRef.current &&
      !olderScrollPositionRef.current
    ) {
      olderScrollPositionRef.current = { scrollHeight, scrollTop };
      loadMoreMessages();
    }
  };

  useLayoutEffect(() => {
    const container = containerRef.current;
    bottomOffsetRef.current = container.scrollHeight - container.clientHeight;

    if (loadingMessages) {
      initialScrollRef.current = true;
      olderScrollPositionRef.current = null;
      return;
    }

    if (initialScrollRef.current) {
      container.scrollTop = bottomOffsetRef.current;
      lastScrollTopRef.current = container.scrollTop;
      atBottomRef.current = true;
      initialScrollRef.current = false;
      return;
    }

    const olderScrollPosition = olderScrollPositionRef.current;
    if (olderScrollPosition) {
      if (loadingOlderMessages) return;
      const addedHeight = container.scrollHeight - olderScrollPosition.scrollHeight;
      container.scrollTop = olderScrollPosition.scrollTop + addedHeight;
      olderScrollPositionRef.current = null;
      return;
    }

    container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  }, [latestMessageId, loadingMessages, loadingOlderMessages]);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const observer = new ResizeObserver(() => {
      const bottomOffset = container.scrollHeight - container.clientHeight;
      if (bottomOffset === bottomOffsetRef.current) return;
      bottomOffsetRef.current = bottomOffset;

      // Ảnh đính kèm có thể đổi chiều cao sau khi tin nhắn đã hiển thị.
      if (atBottomRef.current && !initialScrollRef.current && !olderScrollPositionRef.current) {
        container.scrollTop = bottomOffset;
      }
    });

    observer.observe(contentRef.current);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  return (
    <Box
      ref={containerRef}
      onScroll={handleScroll}
      sx={{
        flex: 1,
        minHeight: 0,
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: '#f8f9fa',
      }}
    >
      <Box ref={contentRef} sx={{ flex: '1 0 auto', p: { xs: 1, md: 2 }, display: 'flex', flexDirection: 'column' }}>
        {/* Vòng quay Loading tự động hiển thị khi đang nạp tin nhắn cũ ở đỉnh */}
        {loadingOlderMessages && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 1.5 }}>
            <CircularProgress size={24} />
          </Box>
        )}

        {/* Thông báo khi không còn tin nhắn cũ hơn để tải */}
        {!hasMoreMessages && messages.length > 15 && (
          <Box sx={{ textAlign: 'center', py: 1 }}>
            <Typography variant="caption" color="text.disabled">
              Đã hiển thị toàn bộ lịch sử tin nhắn
            </Typography>
          </Box>
        )}

        {/* Thông báo khi cuộc hội thoại mới tinh chưa có tin nhắn nào */}
        {messages.length === 0 && !loadingMessages && (
          <Box sx={{ m: 'auto', textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              Chưa có tin nhắn nào. Hãy gửi lời chào đầu tiên!
            </Typography>
          </Box>
        )}

        {/* Danh sách tin nhắn */}
        {messages.map((msg) => {
          const senderId = typeof msg.sender === 'object' ? msg.sender?._id : msg.sender;
          const isOwn = senderId?.toString() === user?._id?.toString();

          return (
            <MessageItem
              key={msg._id}
              message={msg}
              isOwn={isOwn}
              isGroup={currentConversation?.isGroup}
            />
          );
        })}
        {children}
      </Box>
    </Box>
  );
};

export default MessageList;
