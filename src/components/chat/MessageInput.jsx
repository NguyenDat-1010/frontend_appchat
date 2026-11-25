import React, { useState, useRef } from 'react';
import {
  Box,
  TextField,
  IconButton,
  Tooltip,
  Chip,
  CircularProgress,
} from '@mui/material';
import SendIcon from '@mui/icons-material/Send';
import AttachFileIcon from '@mui/icons-material/AttachFile';
import { useChat } from '../../context/ChatContext';

const MessageInput = () => {
  const { sendMessage } = useChat();
  const [content, setContent] = useState('');
  const [files, setFiles] = useState([]);
  const [sending, setSending] = useState(false);
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    if (e.target.files) {
      // Backend cho phép tối đa 5 file
      const selected = Array.from(e.target.files).slice(0, 5);
      setFiles(selected);
    }
  };

  const handleRemoveFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    if ((!content.trim() && files.length === 0) || sending) return;

    setSending(true);
    const result = await sendMessage({
      content: content.trim(),
      files,
    });
    setSending(false);

    if (result.success) {
      setContent('');
      setFiles([]);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleKeyDown = (e) => {
    // Nhấn Enter để gửi, Shift + Enter để xuống dòng
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <Box
      component="form"
      onSubmit={handleSend}
      sx={{
        p: 1.5,
        borderTop: '1px solid #e0e0e0',
        backgroundColor: '#ffffff',
      }}
    >
      {/* Preview các tệp đính kèm được chọn */}
      {files.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 1 }}>
          {files.map((file, idx) => (
            <Chip
              key={idx}
              label={file.name}
              size="small"
              onDelete={() => handleRemoveFile(idx)}
              variant="outlined"
              color="primary"
            />
          ))}
        </Box>
      )}

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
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
          placeholder="Nhập tin nhắn... (Nhấn Enter để gửi)"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={sending}
          sx={{
            '& .MuiOutlinedInput-root': {
              borderRadius: 3,
            },
          }}
        />

        <IconButton
          color="primary"
          type="submit"
          disabled={(!content.trim() && files.length === 0) || sending}
        >
          {sending ? <CircularProgress size={24} /> : <SendIcon />}
        </IconButton>
      </Box>
    </Box>
  );
};

export default MessageInput;
