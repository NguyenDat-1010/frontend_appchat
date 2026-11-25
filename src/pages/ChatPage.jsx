import React from 'react';
import { Box } from '@mui/material';
import Sidebar from '../components/chat/Sidebar';
import ChatWindow from '../components/chat/ChatWindow';

const ChatPage = () => {
  return (
    <Box
      sx={{
        display: 'flex',
        height: '100vh',
        width: '100vw',
        overflow: 'hidden',
        backgroundColor: '#ffffff',
      }}
    >
      {/* Sidebar bên trái: Danh sách hội thoại */}
      <Sidebar />

      {/* Cửa sổ chat bên phải */}
      <ChatWindow />
    </Box>
  );
};

export default ChatPage;
