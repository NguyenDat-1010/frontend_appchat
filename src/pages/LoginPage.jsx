import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  Alert,
  CircularProgress,
  Divider,
  Link as MuiLink,
} from '@mui/material';
import { GoogleLogin } from '@react-oauth/google';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTurnstile } from '../components/Turnstile';
import { pushConversationId } from '../utils/pushNotifications';

const LoginPage = () => {
  const navigate = useNavigate();
  const { search, state } = useLocation();
  const conversationId = pushConversationId(search);
  const destination = conversationId ? `/?conversation=${conversationId}` : '/';
  const { login, loginWithGoogle, user } = useAuth();
  const hasGoogleClientId = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const turnstile = useTurnstile('login');

  // Nếu đã đăng nhập, tự chuyển về trang chat
  React.useEffect(() => {
    if (user) {
      navigate(destination, { replace: true });
    }
  }, [user, navigate, destination]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || !turnstile.token) return;
    setError('');

    if (!email.trim() || !password) {
      setError('Vui lòng nhập đầy đủ Email và Mật khẩu');
      return;
    }

    setSubmitting(true);
    const result = await login(email.trim(), password, turnstile.token);
    setSubmitting(false);

    if (result.success) {
      navigate(destination, { replace: true });
    } else {
      turnstile.reset();
      setError(result.message);
    }
  };

  return (
    <Box
      sx={{
        display: 'flex',
        minHeight: '100vh',
        '@supports (height: 100dvh)': { minHeight: '100dvh' },
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#f0f2f5',
        p: 2,
      }}
    >
      <Card sx={{ maxWidth: 420, width: '100%', boxShadow: 4, borderRadius: 2 }}>
        <CardContent sx={{ p: { xs: 2, sm: 4 } }}>
          <Typography variant="h5" component="h1" fontWeight="bold" align="center" gutterBottom>
            Đăng Nhập
          </Typography>
          <Typography variant="body2" color="text.secondary" align="center" sx={{ mb: 3 }}>
            Chào mừng bạn đến với ứng dụng Chat Realtime
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          {(state?.registrationVerified || state?.registrationComplete) && (
            <Alert severity="success" sx={{ mb: 2 }}>
              {state.registrationVerified ? 'Email đã được xác minh.' : 'Đăng ký thành công.'} Bạn có thể đăng nhập.
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit} noValidate>
            <TextField
              margin="normal"
              required
              fullWidth
              id="email"
              label="Địa chỉ Email"
              name="email"
              autoComplete="email"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <TextField
              margin="normal"
              required
              fullWidth
              name="password"
              label="Mật khẩu"
              type="password"
              id="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            {turnstile.widget}
            <Button
              type="submit"
              fullWidth
              variant="contained"
              size="large"
              disabled={submitting || !turnstile.token}
              sx={{ mt: 3, mb: 2, py: 1.2 }}
            >
              {submitting ? <CircularProgress size={24} color="inherit" /> : 'Đăng Nhập'}
            </Button>

            {hasGoogleClientId && (
              <>
                <Divider sx={{ my: 2 }}>Hoặc</Divider>
                <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
                  <GoogleLogin
                    onSuccess={async (credentialResponse) => {
                      setError('');
                      setSubmitting(true);
                      const result = await loginWithGoogle(credentialResponse.credential);
                      setSubmitting(false);
                      if (result.success) {
                        navigate(destination, { replace: true });
                      } else {
                        setError(result.message);
                      }
                    }}
                    onError={() => {
                      setError('Đăng nhập Google thất bại. Vui lòng thử lại!');
                    }}
                  />
                </Box>
              </>
            )}

            <Box sx={{ textAlign: 'center', mt: 2 }}>
              <Typography variant="body2">
                Chưa có tài khoản?{' '}
                <MuiLink component={Link} to="/register" underline="hover" fontWeight="bold">
                  Đăng ký ngay
                </MuiLink>
              </Typography>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
};

export default LoginPage;
