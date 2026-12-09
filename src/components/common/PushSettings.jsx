import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, Divider, Typography } from '@mui/material';
import axiosClient from '../../api/axiosClient';
import {
  disablePush, enablePush, getPushRegistration, getStoredPush, supportsPush
} from '../../utils/pushNotifications';

const PushSettings = ({ userId }) => {
  const supported = supportsPush();
  const [publicKey, setPublicKey] = useState(null);
  const [permission, setPermission] = useState(() => supported ? Notification.permission : 'unsupported');
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(supported);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!supported) return;
    const controller = new AbortController();
    const load = async () => {
      try {
        const { data } = await axiosClient.get('/api/push/config', { signal: controller.signal });
        const stored = getStoredPush();
        if (data.publicKey) await navigator.serviceWorker.register('/push-sw.js');
        if (stored?.userId === userId) {
          const registration = await getPushRegistration();
          const subscription = await registration?.pushManager.getSubscription();
          if (subscription) {
            const status = await axiosClient.get(`/api/push/subscriptions/${stored.id}`, { signal: controller.signal });
            if (!controller.signal.aborted) setEnabled(status.data.enabled);
          }
        }
        if (!controller.signal.aborted) setPublicKey(data.publicKey);
      } catch {
        if (!controller.signal.aborted) setError('Không thể tải cài đặt thông báo. Hãy thử mở lại trang hồ sơ.');
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    };
    load();
    return () => controller.abort();
  }, [supported, userId]);

  const toggle = async () => {
    setBusy(true);
    setError('');
    try {
      if (enabled) {
        await disablePush(userId);
        setEnabled(false);
      } else {
        setEnabled(await enablePush(publicKey, userId));
      }
    } catch (error) {
      if (enabled && !getStoredPush()) setEnabled(false);
      setError(error.response?.data?.message || 'Không thể cập nhật thông báo. Hãy thử lại.');
    } finally {
      setPermission(Notification.permission);
      setBusy(false);
    }
  };

  return (
    <Box sx={{ mt: 3 }}>
      <Divider sx={{ mb: 2 }} />
      <Typography variant="subtitle2" sx={{ mb: 1 }}>Thông báo tin nhắn</Typography>
      {!supported && <Typography variant="body2">Trình duyệt này không hỗ trợ thông báo nền.</Typography>}
      {supported && permission === 'denied' && (
        <Typography variant="body2" sx={{ mb: 1 }}>Thông báo đang bị chặn trong cài đặt trình duyệt.</Typography>
      )}
      {supported && !busy && !publicKey && !enabled && !error && (
        <Typography variant="body2">Máy chủ chưa bật thông báo nền.</Typography>
      )}
      {(enabled || (publicKey && permission !== 'denied')) && (
        <Button variant="outlined" onClick={toggle} disabled={busy}>
          {enabled ? 'Tắt thông báo trên trình duyệt này' : 'Bật thông báo trên trình duyệt này'}
        </Button>
      )}
      {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
    </Box>
  );
};

export default PushSettings;
