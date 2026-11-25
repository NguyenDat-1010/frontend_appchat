import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { Box, CircularProgress, Typography } from '@mui/material';
import MessageItem from './MessageItem';
import { useChat } from '../../context/ChatContext';
import { useAuth } from '../../context/AuthContext';

const MessageList = () => {
  const {
    messages,
    loadingMessages,
    loadingOlderMessages,
    hasMoreMessages,
    loadMoreMessages,
    currentConversation,
  } = useChat();
  const { user } = useAuth();

  const messagesEndRef = useRef(null);
  const containerRef = useRef(null);

  // Ref lưu chiều cao của danh sách trước khi nạp thêm tin nhắn cũ
  const prevScrollHeightRef = useRef(0);
  // Cờ đánh dấu có phải vừa tải tin nhắn cũ hay không
  const isLoadingOlderRef = useRef(false);
  // Lưu ID cuộc hội thoại trước đó để phát hiện khi người dùng đổi sang hội thoại khác
  const prevConversationIdRef = useRef(currentConversation?._id);

  /**
   * XỬ LÝ SỰ KIỆN CUỘN (SCROLL LISTENER):
   * Tự động phát hiện khi người dùng cuộn lên gần đỉnh danh sách (<= 60px)
   * để tự động tải thêm tin nhắn cũ hơn thay vì phải bấm nút thủ công
   */
  const handleScroll = () => {
    const container = containerRef.current;
    if (!container) return;

    // Khi cuộn lên sát đỉnh (scrollTop <= 60px) và vẫn còn tin nhắn cũ hơn chưa tải
    if (
      container.scrollTop <= 60 &&
      hasMoreMessages &&
      !loadingOlderMessages &&
      !loadingMessages
    ) {
      console.log('[MessageList] Người dùng cuộn lên đỉnh -> Tự động nạp tin nhắn cũ hơn');
      // Lưu lại chiều cao hiện tại để sau khi chèn tin nhắn cũ sẽ bù lại vị trí cuộn
      prevScrollHeightRef.current = container.scrollHeight;
      isLoadingOlderRef.current = true;
      loadMoreMessages();
    }
  };

  /**
   * GIỮ VỊ TRÍ CUỘN MƯỢT MÀ BẰNG useLayoutEffect:
   * Chạy đồng bộ ngay trước khi trình duyệt vẽ lại màn hình (paint):
   * 1. Nếu vừa nạp tin nhắn cũ: Giữ nguyên vị trí mắt nhìn của người dùng, không bị nhảy giật.
   * 2. Nếu là tin nhắn mới gửi/nhận hoặc vừa mở cuộc trò chuyện: Tự động cuộn xuống đáy.
   */
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isNewConversation = prevConversationIdRef.current !== currentConversation?._id;
    prevConversationIdRef.current = currentConversation?._id;

    if (isNewConversation) {
      // Khi đổi sang hội thoại khác -> Luôn cuộn xuống đáy ngay lập tức
      container.scrollTop = container.scrollHeight;
      isLoadingOlderRef.current = false;
      return;
    }

    if (isLoadingOlderRef.current) {
      // Tính độ chênh lệch chiều cao khi tin nhắn cũ được chèn thêm vào đầu danh sách
      const heightDifference = container.scrollHeight - prevScrollHeightRef.current;
      // Bù lại vị trí cuộn tương ứng để nội dung hiển thị đứng yên
      container.scrollTop = heightDifference;
      isLoadingOlderRef.current = false;
    } else {
      // Tin nhắn mới phát sinh -> Cuộn xuống cuối
      if (messagesEndRef.current && !loadingMessages) {
        messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [messages, loadingMessages, currentConversation?._id]);

  return (
    <Box
      ref={containerRef}
      onScroll={handleScroll}
      sx={{
        flex: 1,
        overflowY: 'auto',
        p: 2,
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: '#f8f9fa',
        scrollBehavior: 'auto', // Tắt smooth scroll mặc định để giữ vị trí chính xác khi nạp tin nhắn
      }}
    >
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

      {/* Phần tử mốc để cuộn xuống đáy */}
      <div ref={messagesEndRef} />
    </Box>
  );
};

export default MessageList;
