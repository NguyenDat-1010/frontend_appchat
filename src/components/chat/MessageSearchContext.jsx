import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Alert, Box, Button, CircularProgress } from '@mui/material';
import axiosClient from '../../api/axiosClient';
import MessageItem from './MessageItem';

const MessageSearchContext = ({ conversation, messageId, currentUserId, onClose }) => {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const anchorRef = useRef(null);

  useEffect(() => {
    const request = new AbortController();
    const loadContext = async () => {
      try {
        const { data } = await axiosClient.get(
          `/api/message/${conversation._id}/context/${messageId}`,
          { signal: request.signal }
        );
        if (!request.signal.aborted) setResult(data);
      } catch (failure) {
        if (!request.signal.aborted) {
          setError(failure.response?.data?.message || 'Không thể mở vị trí tin nhắn.');
        }
      }
    };
    loadContext();
    return () => request.abort();
  }, [conversation._id, messageId, attempt]);

  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    anchor.scrollIntoView({ block: 'center' });
    anchor.focus({ preventScroll: true });
  }, [result]);

  const retry = () => {
    setError('');
    setAttempt((value) => value + 1);
  };

  return (
    <>
      <Box sx={{ px: 1.5, py: 0.5, borderBottom: 1, borderColor: 'divider' }}>
        <Button onClick={onClose}>Quay lại tin mới</Button>
      </Box>
      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: 2, bgcolor: '#f8f9fa' }}>
        {error && (
          <Alert severity="error" action={<Button onClick={retry}>Thử lại</Button>}>
            {error}
          </Alert>
        )}
        {!result && !error && <CircularProgress size={24} aria-label="Đang mở tin nhắn" />}
        {result?.data.map((message) => {
          const isAnchor = message._id === result.anchorId;
          const senderId = message.sender?._id ?? message.sender;
          return (
            <Box
              key={message._id}
              ref={isAnchor ? anchorRef : undefined}
              tabIndex={isAnchor ? -1 : undefined}
              aria-label={isAnchor ? 'Tin nhắn được chọn' : undefined}
              sx={isAnchor ? {
                borderRadius: 2, bgcolor: 'action.selected', outline: '2px solid', outlineColor: 'primary.main',
              } : undefined}
            >
              <MessageItem
                message={message}
                isOwn={senderId === currentUserId}
                isGroup={conversation.isGroup}
              />
            </Box>
          );
        })}
      </Box>
    </>
  );
};

export default MessageSearchContext;
