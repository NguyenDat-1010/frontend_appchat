import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert, Box, Button, CircularProgress, List, ListItemButton, TextField, Typography,
} from '@mui/material';
import axiosClient from '../../api/axiosClient';
import { formatTime } from '../../utils/formatters';

const MessageSearch = ({ conversationId, open, onSelect }) => {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const requestRef = useRef(null);
  const inputRef = useRef(null);
  const keyword = query.trim();

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const loadPage = useCallback(async (before) => {
    requestRef.current?.abort();
    const request = new AbortController();
    requestRef.current = request;
    setLoading(true);
    setError('');
    try {
      const { data } = await axiosClient.get(`/api/message/${conversationId}/search`, {
        params: { q: keyword, before },
        signal: request.signal,
      });
      if (request.signal.aborted) return;
      setPage((previous) => ({
        messages: before ? [...(previous?.messages ?? []), ...data.data] : data.data,
        nextCursor: data.pagination.hasMore ? data.pagination.nextCursor : null,
      }));
    } catch (failure) {
      if (!request.signal.aborted) {
        setError(failure.response?.data?.message || 'Không thể tìm tin nhắn.');
      }
    } finally {
      if (!request.signal.aborted) setLoading(false);
    }
  }, [conversationId, keyword]);

  useEffect(() => {
    if (keyword.length < 2) return;
    const timer = setTimeout(() => loadPage(), 300);
    return () => {
      clearTimeout(timer);
      requestRef.current?.abort();
    };
  }, [keyword, loadPage]);

  const handleChange = (event) => {
    const value = event.target.value;
    if (value.trim() !== keyword) {
      requestRef.current?.abort();
      setPage(null);
      setError('');
      setLoading(value.trim().length >= 2);
    }
    setQuery(value);
  };

  return (
    <Box
      hidden={!open}
      sx={{
        p: 1.5,
        maxHeight: { xs: '55%', md: 'none' },
        overflowY: 'auto',
        borderBottom: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
      }}
    >
      <TextField
        label="Tìm trong hội thoại"
        size="small"
        fullWidth
        value={query}
        inputRef={inputRef}
        inputProps={{ maxLength: 100 }}
        onChange={handleChange}
      />
      {keyword.length < 2 && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Nhập ít nhất 2 ký tự.
        </Typography>
      )}
      {page?.messages.length > 0 && (
        <List aria-label="Kết quả tìm kiếm" dense sx={{ maxHeight: '24vh', overflowY: 'auto' }}>
          {page.messages.map((message) => (
            <ListItemButton key={message._id} onClick={() => onSelect(message._id)} sx={{ display: 'block' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
                <Typography variant="subtitle2" noWrap>{message.sender?.username || 'Người dùng'}</Typography>
                <Typography component="time" dateTime={message.createdAt} variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
                  {formatTime(message.createdAt)}
                </Typography>
              </Box>
              <Typography variant="body2" noWrap>{message.content}</Typography>
            </ListItemButton>
          ))}
        </List>
      )}
      {error && (
        <Alert
          severity="error"
          sx={{ mt: 1 }}
          action={<Button onClick={() => loadPage(page?.nextCursor)}>Thử lại</Button>}
        >
          {error}
        </Alert>
      )}
      {loading && <CircularProgress size={22} aria-label="Đang tìm tin nhắn" sx={{ mt: 1 }} />}
      {!loading && !error && page?.messages.length === 0 && (
        <Typography role="status" variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Không tìm thấy tin nhắn phù hợp.
        </Typography>
      )}
      {!loading && !error && page?.nextCursor && (
        <Button onClick={() => loadPage(page.nextCursor)}>Tải thêm</Button>
      )}
    </Box>
  );
};

export default MessageSearch;
