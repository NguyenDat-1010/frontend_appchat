import React, { useEffect, useRef } from 'react';
import { Box } from '@mui/material';
import Sidebar from '../components/chat/Sidebar';
import ChatWindow from '../components/chat/ChatWindow';
import { useChat } from '../context/ChatContext';

const ChatPage = () => {
  const { currentConversation } = useChat();
  const pageRef = useRef(null);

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
    </Box>
  );
};

export default ChatPage;
