import React, { useCallback, useEffect, useRef } from 'react';
import {
  Box,
  TextField,
  IconButton,
  Tooltip,
  Chip,
  CircularProgress,
  Alert,
  useMediaQuery,
} from '@mui/material';
import SendIcon from '@mui/icons-material/Send';
import AttachFileIcon from '@mui/icons-material/AttachFile';
import { useChat } from '../../context/ChatContext';
import { useSocket } from '../../context/SocketContext';

const emptyDraft = { content: '', files: [], clientMessageId: null, error: '', sending: false };

const MessageInput = ({ draft = emptyDraft, updateDraft }) => {
  const { sendMessage, currentConversation } = useChat();
  const conversationId = currentConversation._id;
  const { readyConnection } = useSocket();
  const isMobileLayout = useMediaQuery((theme) => theme.breakpoints.down('md'));
  const { content, files, error: sendError, sending } = draft;
  const fileInputRef = useRef(null);
  const sendingRef = useRef(false);
  const typingTimer = useRef(null);
  const lastTyping = useRef(0);

  const stopTyping = useCallback(() => {
    if (!typingTimer.current) return;
    clearTimeout(typingTimer.current);
    typingTimer.current = null;
    const socket = readyConnection?.socket;
    if (socket?.connected && socket.id === readyConnection.id) {
      socket.emit('message:typing', { conversationId, isTyping: false });
    }
  }, [conversationId, readyConnection]);

  useEffect(() => stopTyping, [stopTyping]);

  const handleChange = (event) => {
    const content = event.target.value;
    editDraft({ content });
    if (!content.trim()) return stopTyping();
    const socket = readyConnection?.socket;
    if (!socket?.connected || socket.id !== readyConnection.id) return;
    const now = Date.now();
    if (!typingTimer.current || now - lastTyping.current >= 2000) {
      socket.emit('message:typing', { conversationId, isTyping: true });
      lastTyping.current = now;
    }
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(stopTyping, 4000);
  };

  const editDraft = (changes) => {
    updateDraft((previous = emptyDraft) => ({ ...previous, ...changes, clientMessageId: null, error: '' }));
  };

  const handleFileChange = (e) => {
    if (e.target.files) {
      // Backend cho phép tối đa 5 file
      const selected = Array.from(e.target.files).slice(0, 5);
      editDraft({ files: selected });
      e.target.value = '';
    }
  };

  const handleRemoveFile = (index) => {
    editDraft({ files: files.filter((_, i) => i !== index) });
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    if ((!content.trim() && files.length === 0) || sending || sendingRef.current) return;

    stopTyping();
    const clientMessageId = draft.clientMessageId ?? globalThis.crypto.randomUUID();
    const attempt = { ...draft, clientMessageId, error: '', sending: true };
    sendingRef.current = true;
    updateDraft(() => attempt);
    const result = await sendMessage({
      content: content.trim(),
      files,
      clientMessageId,
    });
    sendingRef.current = false;
    updateDraft((previous) => previous === attempt
      ? (result.success ? emptyDraft : { ...attempt, sending: false, error: result.message })
      : previous);
  };

  const handleKeyDown = (e) => {
    // Nhấn Enter để gửi, Shift + Enter để xuống dòng
    if (!isMobileLayout && e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <Box
      component="form"
      onSubmit={handleSend}
      sx={{
        p: { xs: 1, md: 1.5 },
        flexShrink: 0,
        overflowWrap: 'anywhere',
        borderTop: '1px solid #e0e0e0',
        backgroundColor: '#ffffff',
      }}
    >
      {sendError && <Alert severity="error" sx={{ mb: 1 }}>{sendError} Bạn có thể bấm gửi lại.</Alert>}
      {/* Preview các tệp đính kèm được chọn */}
      {files.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 1 }}>
          {files.map((file, idx) => (
            <Chip
              key={idx}
              label={file.name}
              size="small"
              onDelete={sending ? undefined : () => handleRemoveFile(idx)}
              variant="outlined"
              color="primary"
              sx={{ maxWidth: '100%' }}
            />
          ))}
        </Box>
      )}

      <Box sx={{
        display: 'flex',
        alignItems: 'center',
        gap: { xs: 0.5, md: 1 },
        '& > .MuiIconButton-root': { minWidth: { xs: 44, md: 'auto' }, minHeight: { xs: 44, md: 'auto' } },
      }}>
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          multiple
          style={{ display: 'none' }}
        />

        <Tooltip title="Đính kèm file hoặc ảnh (tối đa 5 file)">
          <IconButton
            size="small"
            color="primary"
            aria-label="Đính kèm tệp"
            onClick={() => fileInputRef.current?.click()}
            disabled={sending}
          >
            <AttachFileIcon />
          </IconButton>
        </Tooltip>

        <TextField
          fullWidth
          multiline
          maxRows={4}
          size="small"
          placeholder={isMobileLayout ? 'Nhập tin nhắn…' : 'Nhập tin nhắn... (Nhấn Enter để gửi)'}
          inputProps={{ 'aria-label': 'Nội dung tin nhắn' }}
          value={content}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          disabled={sending}
          sx={{
            minWidth: 0,
            '& .MuiOutlinedInput-root': {
              borderRadius: 3,
            },
          }}
        />

        <IconButton
          color="primary"
          type="submit"
          aria-label="Gửi tin nhắn"
          disabled={(!content.trim() && files.length === 0) || sending}
        >
          {sending ? <CircularProgress size={24} /> : <SendIcon />}
        </IconButton>
      </Box>
    </Box>
  );
};

export default MessageInput;
