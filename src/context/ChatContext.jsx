import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import axiosClient from '../api/axiosClient';
import { useAuth } from './AuthContext';
import { useSocket } from './SocketContext';

const ChatContext = createContext(null);

const messageCursor = (message) => `${message.createdAt}_${message._id}`;

const mergeMessages = (previous, incoming) => {
  const byId = new Map(previous.map((message) => [message._id, message]));
  for (const message of incoming) {
    const existing = byId.get(message._id);
    byId.set(message._id, existing ? {
      ...existing,
      ...message,
      readBy: [...new Set([...(existing.readBy || []), ...(message.readBy || [])])],
    } : message);
  }
  return [...byId.values()].sort((first, second) => messageCursor(first).localeCompare(messageCursor(second)));
};

export const ChatProvider = ({ children }) => {
  const { user, loading: loadingAuth } = useAuth();
  const { socket, readyConnection } = useSocket();

  const [conversations, setConversations] = useState([]);
  const [currentConversation, setCurrentConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [conversationsLoaded, setConversationsLoaded] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingOlderMessages, setLoadingOlderMessages] = useState(false);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);
  const messageRequestRef = useRef(null);
  const [finishedHistory, setFinishedHistory] = useState(null);

  // Ref lưu currentConversation để tránh stale closure trong socket callbacks
  const currentConversationRef = useRef(currentConversation);
  useEffect(() => {
    currentConversationRef.current = currentConversation;
  }, [currentConversation]);

  /**
   * Lấy danh sách cuộc trò chuyện của người dùng hiện tại
   */
  const conversationRequestRef = useRef(null);
  const fetchConversations = useCallback(async () => {
    if (loadingAuth || !user) return;
    conversationRequestRef.current?.abort();
    const request = new AbortController();
    conversationRequestRef.current = request;
    setLoadingConversations(true);
    try {
      const res = await axiosClient.get('/api/conversation', { signal: request.signal });
      // Dữ liệu trả về từ backend: { message: "...", data: [...] }
      const list = res.data?.data || [];
      if (!request.signal.aborted) {
        setConversations(list);
        setConversationsLoaded(true);
      }
    } catch (error) {
      if (!request.signal.aborted) console.error('Lỗi khi tải danh sách hội thoại:', error);
    } finally {
      if (!request.signal.aborted) setLoadingConversations(false);
    }
  }, [loadingAuth, user]);

  useEffect(() => {
    fetchConversations();
    return () => conversationRequestRef.current?.abort();
  }, [fetchConversations]);

  /**
   * Đánh dấu các tin nhắn trong hội thoại là đã đọc
   */
  const markConversationAsRead = useCallback(async (conversationId) => {
    if (!conversationId) return;
    try {
      await axiosClient.patch(`/api/message/${conversationId}/read`);
      // Cập nhật số tin nhắn chưa đọc unreadCount = 0 trong state conversations
      setConversations((prev) =>
        prev.map((c) => (c._id === conversationId ? { ...c, unreadCount: 0 } : c))
      );
    } catch (err) {
      console.warn('Lỗi khi gọi markasRead:', err);
    }
  }, []);

  /**
   * Chọn hội thoại hiện tại và tải tin nhắn ban đầu
   */
  const selectConversation = useCallback(
    async (conversation) => {
      messageRequestRef.current?.abort();
      const request = conversation ? {
        controller: new AbortController(),
        conversationId: conversation._id,
        cursor: null,
        syncedConnection: null,
        loadingOlder: false,
        abort() { this.controller.abort(); },
        get signal() { return this.controller.signal; },
      } : null;
      messageRequestRef.current = request;

      currentConversationRef.current = conversation;
      setCurrentConversation(conversation);
      setFinishedHistory(null);
      setMessages([]);
      setHasMoreMessages(false);
      setNextCursor(null);
      setLoadingOlderMessages(false);
      setLoadingMessages(Boolean(conversation));
      if (!request) return;

      const { signal } = request;
      try {
        // Tải 20 tin nhắn mới nhất
        const res = await axiosClient.get(`/api/message/${conversation._id}?limit=20`, { signal });
        if (signal.aborted) return;
        const fetchedMessages = res.data?.data || [];
        const pagination = res.data?.pagination || {};

        request.cursor = fetchedMessages.length ? messageCursor(fetchedMessages.at(-1)) : 'start';
        setMessages((previous) => mergeMessages(previous, fetchedMessages));
        setHasMoreMessages(pagination.hasMore || false);
        setNextCursor(pagination.nextBeforeCursor || pagination.nextCursor || null);

        // Đánh dấu đã đọc
        if (conversation.unreadCount > 0) {
          markConversationAsRead(conversation._id);
        }
      } catch (error) {
        if (!signal.aborted) console.error('Lỗi khi tải tin nhắn của hội thoại:', error);
      } finally {
        if (!signal.aborted) {
          setLoadingMessages(false);
          setFinishedHistory(request);
        }
      }
    },
    [markConversationAsRead]
  );

  useEffect(() => {
    if (!user) {
      selectConversation(null);
      setConversations([]);
      setConversationsLoaded(false);
    }
    return () => messageRequestRef.current?.abort();
  }, [user?._id, selectConversation]);

  useEffect(() => {
    if (readyConnection?.socket === socket && socket.connected) fetchConversations();
  }, [readyConnection, socket, fetchConversations]);

  useEffect(() => {
    const request = finishedHistory;
    if (!request || request !== messageRequestRef.current ||
        !readyConnection || readyConnection.socket !== socket ||
        request.syncedConnection === readyConnection) return;

    const controller = new AbortController();
    const { signal } = controller;
    let retryTimer;
    let retryDelay = 1000;
    const isCurrent = () => !signal.aborted && !request.signal.aborted &&
      socket.connected && socket.id === readyConnection.id;

    const catchUp = async () => {
      try {
        if (!isCurrent()) return;
        if (!request.cursor) {
          const { data } = await axiosClient.get(`/api/message/${request.conversationId}`, { signal });
          if (!isCurrent()) return;
          setMessages((previous) => mergeMessages(previous, data.data));
          request.cursor = data.data.length ? messageCursor(data.data.at(-1)) : 'start';
          setHasMoreMessages(data.pagination.hasMore);
          setNextCursor(data.pagination.nextBeforeCursor || data.pagination.nextCursor);
        }

        let hasMore;
        do {
          const { data } = await axiosClient.get(`/api/message/${request.conversationId}`, {
            params: { after: request.cursor, limit: 100 },
            signal,
          });
          if (!isCurrent()) return;
          setMessages((previous) => mergeMessages(previous, data.data));
          request.cursor = data.pagination.nextCursor || request.cursor;
          hasMore = data.pagination.hasMore;
        } while (hasMore);

        request.syncedConnection = readyConnection;
        markConversationAsRead(request.conversationId);
      } catch (error) {
        if (!isCurrent()) return;
        const status = error.response?.status;
        if (status === 403 || status === 404) {
          selectConversation(null);
          fetchConversations();
        } else if (!status || status === 429 || status >= 500) {
          const retryAfter = Number(error.response?.headers?.['retry-after']) * 1000;
          retryTimer = setTimeout(catchUp, Math.max(retryDelay, retryAfter || 0));
          retryDelay = Math.min(retryDelay * 2, 30000);
        } else {
          console.warn('Không thể đồng bộ tin nhắn:', error.message);
        }
      }
    };

    const cancel = () => {
      clearTimeout(retryTimer);
      controller.abort();
    };
    request.signal.addEventListener('abort', cancel, { once: true });
    catchUp();
    return () => {
      request.signal.removeEventListener('abort', cancel);
      cancel();
    };
  }, [finishedHistory, readyConnection, socket, markConversationAsRead, selectConversation, fetchConversations]);

  /**
   * Tải thêm tin nhắn cũ hơn (phân trang bằng con trỏ before)
   */
  const loadMoreMessages = useCallback(async () => {
    const request = messageRequestRef.current;
    if (!request || request.conversationId !== currentConversation?._id ||
        !request.cursor || request.signal.aborted || request.loadingOlder || !hasMoreMessages || !nextCursor) return;

    const { signal } = request;
    request.loadingOlder = true;
    setLoadingOlderMessages(true);
    try {
      const res = await axiosClient.get(
        `/api/message/${request.conversationId}?before=${encodeURIComponent(nextCursor)}&limit=20`,
        { signal }
      );
      if (signal.aborted) return;
      const olderMessages = res.data?.data || [];
      const pagination = res.data?.pagination || {};

      setMessages((prevMessages) => mergeMessages(prevMessages, olderMessages));

      setHasMoreMessages(pagination.hasMore || false);
      setNextCursor(pagination.nextBeforeCursor || pagination.nextCursor || null);
      return olderMessages.length;
    } catch (error) {
      if (!signal.aborted) console.error('Lỗi khi tải thêm tin nhắn cũ:', error);
    } finally {
      request.loadingOlder = false;
      if (!signal.aborted) setLoadingOlderMessages(false);
    }
  }, [currentConversation?._id, hasMoreMessages, nextCursor]);

  /**
   * Gửi tin nhắn mới (hỗ trợ text và file đính kèm)
   */
  const sendMessage = async ({ content, files = [], clientMessageId }) => {
    const request = messageRequestRef.current;
    if (!request || request.conversationId !== currentConversation?._id || request.signal.aborted) {
      return { success: false, message: 'Chưa chọn cuộc trò chuyện' };
    }

    try {
      const formData = new FormData();
      formData.append('conversationId', request.conversationId);
      if (clientMessageId) formData.append('clientMessageId', clientMessageId);
      if (content && content.trim()) {
        formData.append('content', content.trim());
      }
      if (files && files.length > 0) {
        Array.from(files).forEach((file) => {
          formData.append('files', file);
        });
      }

      const res = await axiosClient.post('/api/message', formData, {
        timeout: 60000,
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      const sentMessage = res.data?.data;

      // CHỐNG TRÙNG MESSAGE: Cập nhật state tin nhắn ngay lập tức nếu chưa có trong danh sách
      if (sentMessage) {
        if (request === messageRequestRef.current && !request.signal.aborted) {
          setMessages((previous) => mergeMessages(previous, [sentMessage]));
        }

        // Cập nhật lastMessage của conversation và đưa lên đầu danh sách
        setConversations((prev) => {
          const updated = prev.map((c) =>
            c._id === request.conversationId &&
              (!c.lastMessage || messageCursor(sentMessage) > messageCursor(c.lastMessage))
              ? { ...c, lastMessage: sentMessage, updatedAt: sentMessage.createdAt }
              : c
          );
          return updated.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
        });
      }

      return { success: true, data: sentMessage };
    } catch (error) {
      const message = error.response?.data?.message || 'Không thể gửi tin nhắn';
      return { success: false, message };
    }
  };

  /**
   * Tạo cuộc trò chuyện 1-1 mới
   */
  const createDirectConversation = async (userId) => {
    try {
      const res = await axiosClient.post('/api/conversation/create', { userId });
      const newConv = res.data?.conversation;
      await fetchConversations();
      if (newConv) {
        selectConversation(newConv);
      }
      return { success: true, conversation: newConv };
    } catch (error) {
      // Nếu conversation đã tồn tại, backend trả về mã 400 kèm conversation hiện có
      if (error.response?.data?.conversation) {
        const existing = error.response.data.conversation;
        selectConversation(existing);
        return { success: true, conversation: existing };
      }
      const message = error.response?.data?.message || 'Không thể tạo cuộc trò chuyện';
      return { success: false, message };
    }
  };

  /**
   * Tạo nhóm chat mới
   */
  const createGroupConversation = async ({ name, participants, avatarFile }) => {
    try {
      const res = await axiosClient.postForm('/api/conversation/group/create', {
        name,
        participants,
        avatar: avatarFile,
      });
      const groupConv = res.data?.conversation;
      await fetchConversations();
      if (groupConv) {
        selectConversation(groupConv);
      }
      return { success: true, conversation: groupConv };
    } catch (error) {
      const message = error.response?.data?.message || 'Không thể tạo nhóm';
      return { success: false, message };
    }
  };

  /**
   * Cập nhật thông tin nhóm (Tên, Ảnh đại diện)
   */
  const updateGroupInfo = async (conversationId, { name, avatarFile }) => {
    try {
      const res = await axiosClient.putForm(`/api/conversation/group/${conversationId}`, {
        name,
        avatar: avatarFile,
      });
      const updatedConv = res.data?.conversation;
      // Cập nhật lại trong danh sách hội thoại
      setConversations((prev) =>
        prev.map((c) => (c._id === conversationId ? { ...c, ...updatedConv } : c))
      );
      if (currentConversationRef.current?._id === conversationId) {
        setCurrentConversation((prev) => ({ ...prev, ...updatedConv }));
      }
      return { success: true, conversation: updatedConv };
    } catch (error) {
      const message = error.response?.data?.message || 'Không thể cập nhật thông tin nhóm';
      return { success: false, message };
    }
  };

  /**
   * Thêm thành viên vào nhóm
   */
  const addGroupMembers = async (conversationId, memberIds) => {
    try {
      const res = await axiosClient.put(`/api/conversation/group/${conversationId}/add`, {
        memberIds,
      });
      const updatedConv = res.data?.conversation;
      setConversations((prev) =>
        prev.map((c) => (c._id === conversationId ? { ...c, ...updatedConv } : c))
      );
      if (currentConversationRef.current?._id === conversationId) {
        setCurrentConversation((prev) => ({ ...prev, ...updatedConv }));
      }
      return { success: true, conversation: updatedConv };
    } catch (error) {
      const message = error.response?.data?.message || 'Không thể thêm thành viên';
      return { success: false, message };
    }
  };

  /**
   * Xóa thành viên hoặc rời nhóm
   */
  const removeGroupMember = async (conversationId, userIdToRemove) => {
    try {
      const res = await axiosClient.put(`/api/conversation/group/${conversationId}/remove`, {
        userIdToRemove,
      });
      const updatedConv = res.data?.conversation;
      // Nếu là chính mình rời nhóm
      if (user?._id?.toString() === userIdToRemove?.toString()) {
        setConversations((prev) => prev.filter((c) => c._id !== conversationId));
        if (currentConversationRef.current?._id === conversationId) {
          selectConversation(null);
        }
      } else {
        setConversations((prev) =>
          prev.map((c) => (c._id === conversationId ? { ...c, ...updatedConv } : c))
        );
        if (currentConversationRef.current?._id === conversationId) {
          setCurrentConversation((prev) => ({ ...prev, ...updatedConv }));
        }
      }
      return { success: true, message: res.data?.message };
    } catch (error) {
      const message = error.response?.data?.message || 'Không thể xóa thành viên';
      return { success: false, message };
    }
  };

  /**
   * XỬ LÝ REALTIME VỚI SOCKET.IO:
   * 1. Lắng nghe 'message:new'
   * 2. Lắng nghe 'message:read'
   * 3. Lắng nghe 'group:created', 'group:member_add', 'group:member_removed', 'group:left', 'group:updated'
   * QUAN TRỌNG: Luôn gọi socket.off() trong cleanup để tránh nhận trùng event!
   */
  useEffect(() => {
    if (!socket) return;

    /**
     * Nhận tin nhắn mới từ socket
     */
    const handleNewMessage = (newMsg) => {
      console.log('[Socket] Nhận tin nhắn mới message:new:', newMsg);
      const activeConv = currentConversationRef.current;
      const currentConvId = activeConv?._id;

      // 1. Nếu tin nhắn thuộc cuộc trò chuyện đang mở -> Thêm vào khung chat
      if (newMsg.conversation === currentConvId) {
        setMessages((previous) => mergeMessages(previous, [newMsg]));
        const request = messageRequestRef.current;
        if (request?.syncedConnection?.socket === socket &&
            request.syncedConnection.id === socket.id && socket.connected) {
          // Advance the cursor only through ordered API pages. Socket events can arrive out of database order.
          markConversationAsRead(currentConvId);
        }
      }

      // 2. Cập nhật danh sách conversations: cập nhật lastMessage và đẩy lên đầu
      setConversations((prevList) => {
        const found = prevList.some((c) => c._id === newMsg.conversation);
        let updatedList;

        if (found) {
          updatedList = prevList.map((c) => {
            if (c._id === newMsg.conversation) {
              if (c.lastMessage && messageCursor(c.lastMessage) >= messageCursor(newMsg)) return c;
              const isCurrentOpen = c._id === currentConvId;
              const senderId = typeof newMsg.sender === 'object' ? newMsg.sender._id : newMsg.sender;
              const isFromMe = senderId === user?._id;

              return {
                ...c,
                lastMessage: newMsg,
                updatedAt: newMsg.createdAt || new Date().toISOString(),
                // Tăng unreadCount nếu không phải hội thoại đang mở và người gửi không phải là mình
                unreadCount: !isCurrentOpen && !isFromMe ? (c.unreadCount || 0) + 1 : c.unreadCount || 0,
              };
            }
            return c;
          });
        } else {
          // Nếu cuộc hội thoại mới tinh vừa phát sinh tin nhắn đầu tiên, fetch lại toàn bộ
          fetchConversations();
          return prevList;
        }

        // Sắp xếp lại theo updatedAt mới nhất lên đầu
        return updatedList.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      });
    };

    /**
     * Nhận sự kiện đã đọc tin nhắn
     */
    const handleMessageRead = ({ conversationId, userId, readAt }) => {
      console.log('[Socket] Nhận sự kiện message:read:', { conversationId, userId, readAt });

      // Cập nhật trạng thái readBy trong messages nếu đang mở conversation này
      if (currentConversationRef.current?._id === conversationId) {
        setMessages((prev) =>
          prev.map((msg) => {
            if (msg.readBy && !msg.readBy.includes(userId)) {
              return { ...msg, readBy: [...msg.readBy, userId] };
            }
            return msg;
          })
        );
      }
    };

    /**
     * Sự kiện tạo nhóm mới
     */
    const handleGroupCreated = (conversation) => {
      console.log('[Socket] Nhận sự kiện group:created:', conversation);
      setConversations((prev) => {
        if (prev.some((c) => c._id === conversation._id)) return prev;
        return [conversation, ...prev];
      });
    };

    /**
     * Sự kiện thêm thành viên vào nhóm
     */
    const handleGroupMemberAdd = ({ conversationId, conversation }) => {
      console.log('[Socket] Nhận sự kiện group:member_add:', conversationId);
      setConversations((prev) =>
        prev.map((c) => (c._id === conversationId ? { ...c, ...conversation } : c))
      );
      if (currentConversationRef.current?._id === conversationId) {
        setCurrentConversation((prev) => ({ ...prev, ...conversation }));
      }
    };

    /**
     * Sự kiện thành viên bị xoá khỏi nhóm
     */
    const handleGroupMemberRemoved = ({ conversationId, removedUserId, conversation }) => {
      console.log('[Socket] Nhận sự kiện group:member_removed:', { conversationId, removedUserId });
      setConversations((prev) =>
        prev.map((c) => (c._id === conversationId ? { ...c, ...conversation } : c))
      );
      if (currentConversationRef.current?._id === conversationId) {
        setCurrentConversation((prev) => ({ ...prev, ...conversation }));
      }
    };

    /**
     * Sự kiện người dùng bị mời ra khỏi nhóm
     */
    const handleGroupLeft = ({ conversationId }) => {
      console.log('[Socket] Nhận sự kiện group:left:', conversationId);
      setConversations((prev) => prev.filter((c) => c._id !== conversationId));
      if (currentConversationRef.current?._id === conversationId) {
        selectConversation(null);
      }
    };

    /**
     * Sự kiện cập nhật thông tin nhóm
     */
    const handleGroupUpdated = (updatedConversation) => {
      console.log('[Socket] Nhận sự kiện group:updated:', updatedConversation);
      setConversations((prev) =>
        prev.map((c) => (c._id === updatedConversation._id ? { ...c, ...updatedConversation } : c))
      );
      if (currentConversationRef.current?._id === updatedConversation._id) {
        setCurrentConversation((prev) => ({ ...prev, ...updatedConversation }));
      }
    };

    // ĐĂNG KÝ LISTENERS
    socket.on('message:new', handleNewMessage);
    socket.on('message:read', handleMessageRead);
    socket.on('group:created', handleGroupCreated);
    socket.on('group:member_add', handleGroupMemberAdd);
    socket.on('group:member_removed', handleGroupMemberRemoved);
    socket.on('group:left', handleGroupLeft);
    socket.on('group:updated', handleGroupUpdated);

    // CLEANUP LISTENER: Cực kỳ quan trọng để chống memory leak và nhận lặp event
    return () => {
      socket.off('message:new', handleNewMessage);
      socket.off('message:read', handleMessageRead);
      socket.off('group:created', handleGroupCreated);
      socket.off('group:member_add', handleGroupMemberAdd);
      socket.off('group:member_removed', handleGroupMemberRemoved);
      socket.off('group:left', handleGroupLeft);
      socket.off('group:updated', handleGroupUpdated);
    };
  }, [socket, user, markConversationAsRead, fetchConversations, selectConversation]);

  const value = {
    conversationsLoaded,
    conversations,
    currentConversation,
    messages,
    loadingConversations,
    loadingMessages,
    loadingOlderMessages,
    hasMoreMessages,
    fetchConversations,
    selectConversation,
    loadMoreMessages,
    sendMessage,
    createDirectConversation,
    createGroupConversation,
    updateGroupInfo,
    addGroupMembers,
    removeGroupMember,
    markConversationAsRead,
  };

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
};

export const useChat = () => {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChat phải được dùng bên trong ChatProvider');
  }
  return context;
};
