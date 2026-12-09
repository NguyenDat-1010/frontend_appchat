import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert, Box, Snackbar } from '@mui/material';
import Sidebar from '../components/chat/Sidebar';
import ChatWindow from '../components/chat/ChatWindow';
import { useChat } from '../context/ChatContext';
import { pushConversationId } from '../utils/pushNotifications';

const ChatPage = () => {
  const { currentConversation, conversations, conversationsLoaded, selectConversation } = useChat();
  const [params, setParams] = useSearchParams();
  const linkedConversationId = pushConversationId(params);
  const [unavailable, setUnavailable] = useState(false);
  const pageRef = useRef(null);

  useEffect(() => {
    if (!linkedConversationId || !conversationsLoaded) return;
    const conversation = conversations.find((item) => item._id === linkedConversationId);
    setUnavailable(!conversation);
    if (conversation && currentConversation?._id !== conversation._id) selectConversation(conversation);
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      next.delete('conversation');
      return next;
    }, { replace: true });
  }, [linkedConversationId, conversations, conversationsLoaded, currentConversation?._id, selectConversation, setParams]);

  useEffect(() => {
    const viewport = window.visualViewport;
    const page = pageRef.current;
    if (!viewport) return;

    const updateHeight = () => {
      if (viewport.scale === 1) {
        page.style.setProperty('--chat-viewport-height', `${viewport.height}px`);
      } else {
        page.style.removeProperty('--chat-viewport-height');
      }
    };

    updateHeight();
    viewport.addEventListener('resize', updateHeight);
    return () => viewport.removeEventListener('resize', updateHeight);
  }, []);

  return (
    <Box
      ref={pageRef}
      sx={{
        display: 'flex',
        height: {
          xs: 'var(--chat-viewport-height, 100vh)',
          md: '100vh',
        },
        '@supports (height: 100dvh)': {
          height: { xs: 'var(--chat-viewport-height, 100dvh)', md: '100dvh' },
        },
        width: '100%',
        overflow: 'hidden',
        backgroundColor: '#ffffff',
      }}
    >
      <Sidebar hiddenOnMobile={Boolean(currentConversation)} />
      <Box sx={{ flex: 1, minWidth: 0, display: { xs: currentConversation ? 'flex' : 'none', md: 'flex' } }}>
        <ChatWindow />
      </Box>
      <Snackbar open={unavailable} autoHideDuration={5000} onClose={() => setUnavailable(false)}>
        <Alert severity="info" onClose={() => setUnavailable(false)}>Hội thoại này hiện không khả dụng.</Alert>
      </Snackbar>
    </Box>
  );
};

export default ChatPage;
