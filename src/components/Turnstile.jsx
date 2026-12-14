import React, { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button } from '@mui/material';

const sitekey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim();
let loading;

function loadTurnstile() {
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      const fail = () => {
        script.remove();
        loading = undefined;
        reject(new Error('Turnstile unavailable'));
      };
      // The async script exposes render on load. Calling ready() here throws.
      script.onload = () => window.turnstile?.render ? resolve(window.turnstile) : fail();
      script.onerror = fail;
      document.head.appendChild(script);
    });
  }
  return loading;
}

function Turnstile({ action, onToken, onRetry }) {
  const container = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!sitekey) return;
    let active = true;
    let widget;
    const fail = () => {
      if (active) {
        onToken('');
        setFailed(true);
      }
    };
    loadTurnstile().then((api) => {
      if (!active) return;
      widget = api.render(container.current, {
        sitekey, action,
        size: container.current.clientWidth < 300 ? 'compact' : 'flexible',
        callback: (token) => {
          if (active) {
            setFailed(false);
            onToken(token);
          }
        },
        'expired-callback': () => active && onToken(''),
        'error-callback': fail,
        'timeout-callback': fail,
      });
    }).catch(fail);
    return () => {
      active = false;
      if (widget != null) window.turnstile.remove(widget);
    };
  }, [action, onToken]);

  if (!sitekey) return <Alert severity="error">Chưa cấu hình Cloudflare Turnstile.</Alert>;
  return (
    <Box sx={{ mt: 2 }}>
      <Box ref={container} sx={{ display: 'flex', justifyContent: 'center' }} />
      {failed && (
        <Alert severity="warning" action={<Button type="button" onClick={onRetry}>Thử lại</Button>}>
          Không thể xác minh bảo mật.
        </Alert>
      )}
    </Box>
  );
}

export function useTurnstile(action) {
  const [token, setToken] = useState('');
  const [attempt, setAttempt] = useState(0);
  const reset = () => {
    setToken('');
    setAttempt(value => value + 1);
  };
  const widget = <Turnstile key={action + attempt} action={action} onToken={setToken} onRetry={reset} />;
  return { token, reset, widget };
}
