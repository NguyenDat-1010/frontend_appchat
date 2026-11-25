/**
 * Định dạng thời gian hiển thị (ví dụ: 14:30 hoặc 23/11/2026)
 */
export const formatTime = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return '';

  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (isToday) {
    return date.toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

/**
 * Lấy thông tin hiển thị (tên, avatar, trạng thái online) của người đối diện trong chat 1-1
 */
export const getConversationDisplay = (conversation, currentUserId, onlineUsers = []) => {
  if (!conversation) return { name: '', avatar: '', isOnline: false, statusText: '' };

  if (conversation.isGroup) {
    return {
      name: conversation.name || 'Nhóm chat',
      avatar: conversation.avatar || '',
      isOnline: false,
      statusText: `${conversation.participants?.length || 0} thành viên`,
    };
  }

  // Cuộc trò chuyện 1-1: Tìm người tham gia khác với currentUserId
  const otherUser = conversation.participants?.find((p) => {
    const id = typeof p === 'string' ? p : p._id || p.id;
    return id && id.toString() !== currentUserId?.toString();
  });

  if (!otherUser) {
    return { name: 'Người dùng', avatar: '', isOnline: false, statusText: 'Offline' };
  }

  const otherUserId = typeof otherUser === 'string' ? otherUser : otherUser._id || otherUser.id;
  const isOnline = Array.isArray(onlineUsers)
    ? onlineUsers.some((uid) => uid?.toString() === otherUserId?.toString())
    : false;

  return {
    name: otherUser.username || otherUser.email || 'Người dùng',
    avatar: otherUser.avatar || '',
    isOnline,
    statusText: isOnline ? 'Online' : 'Offline',
    otherUserId,
  };
};
