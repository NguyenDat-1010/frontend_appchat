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
  Link as MuiLink,
} from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTurnstile } from '../components/Turnstile';
import axiosClient from '../api/axiosClient';

const registrationKey = 'appchat.pendingRegistration';

const RegisterPage = () => {
  const navigate = useNavigate();
  const { register, user } = useAuth();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [registrationId, setRegistrationId] = useState(null);
  React.useEffect(() => {
    let savedId;
    try {
      savedId = sessionStorage.getItem(registrationKey);
    } catch {
      return setRegistrationId('');
    }
    if (!savedId) return setRegistrationId('');
    // Restore an old OTP form only if the server still requires verification.
    let active = true;
    axiosClient.get('/api/auth/register/config').then(({ data }) => {
      if (active) saveRegistration(data.requireEmailVerify ? savedId : '');
    }).catch(() => {
      if (active) setRegistrationId(savedId);
    });
    return () => { active = false; };
  }, []);
  const [code, setCode] = useState('');
  const turnstile = useTurnstile(registrationId ? 'resend' : 'register');

  const saveRegistration = (id) => {
    setRegistrationId(id);
    try {
      if (id) sessionStorage.setItem(registrationKey, id);
      else sessionStorage.removeItem(registrationKey);
    } catch {
      // The current page can still verify the registration without browser storage.
    }
  };

  React.useEffect(() => {
    if (user) {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || !turnstile.token) return;
    setError('');
    setSuccess('');

    if (!username.trim() || !email.trim() || !password) {
      setError('Vui lòng điền đầy đủ tất cả các trường');
      return;
    }

    if (password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp');
      return;
    }

    if (password.length < 6) {
      setError('Mật khẩu phải có ít nhất 6 ký tự');
      return;
    }

    setSubmitting(true);
    const result = await register(username.trim(), email.trim(), password, turnstile.token);
    turnstile.reset();
    setSubmitting(false);

    if (result.success) {
      if (result.data.registered) {
        saveRegistration('');
        navigate('/login', { replace: true, state: { registrationComplete: true } });
        return;
      }
      saveRegistration(result.data.registrationId);
      setPassword('');
      setConfirmPassword('');
    } else {
      setError(result.message);
    }
  };

  const handleVerify = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await axiosClient.post('/api/auth/register/verify', { registrationId, code });
      saveRegistration('');
      navigate('/login', { replace: true, state: { registrationVerified: true } });
    } catch (failure) {
      setError(failure.response?.data?.message || 'Không thể xác minh email. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (submitting || !turnstile.token) return;
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await axiosClient.post('/api/auth/register/resend', { registrationId, turnstileToken: turnstile.token });
      setCode('');
      setSuccess('Đã gửi mã mới. Hãy dùng mã trong email mới nhất.');
    } catch (failure) {
      setError(failure.response?.data?.message || 'Không thể gửi lại mã. Vui lòng thử lại.');
    } finally {
      turnstile.reset();
      setSubmitting(false);
    }
  };

  if (registrationId === null) return <CircularProgress aria-label="Đang tải đăng ký" />;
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
      <Card sx={{ maxWidth: 440, width: '100%', boxShadow: 4, borderRadius: 2 }}>
        <CardContent sx={{ p: { xs: 2, sm: 4 } }}>
          <Typography variant="h5" component="h1" fontWeight="bold" align="center" gutterBottom>
            {registrationId ? 'Xác minh email' : 'Đăng Ký Tài Khoản'}
          </Typography>
          <Typography variant="body2" color="text.secondary" align="center" sx={{ mb: 3 }}>
            {registrationId
              ? 'Nhập mã 6 số đã gửi đến email bạn vừa đăng ký.'
              : 'Tạo tài khoản để kết nối và trò chuyện'}
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          {success && (
            <Alert severity="success" sx={{ mb: 2 }}>
              {success}
            </Alert>
          )}

          {registrationId ? (
            <Box component="form" onSubmit={handleVerify}>
              <TextField
                required
                fullWidth
                autoFocus
                id="verification-code"
                label="Mã xác minh"
                autoComplete="one-time-code"
                inputProps={{ inputMode: 'numeric', maxLength: 6 }}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              <Button type="submit" fullWidth variant="contained" disabled={submitting || code.length !== 6} sx={{ mt: 3 }}>
                Xác minh email
              </Button>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 2 }}>
                <Button type="button" disabled={submitting || !turnstile.token} onClick={handleResend}>Gửi lại mã</Button>
                <Button type="button" disabled={submitting} onClick={() => {
                  turnstile.reset();
                  saveRegistration('');
                  setCode('');
                  setError('');
                  setSuccess('');
                }}>
                  Đăng ký lại
                </Button>
              </Box>
              {turnstile.widget}
            </Box>
          ) : (
            <Box component="form" onSubmit={handleSubmit} noValidate>
              <TextField
                margin="normal"
                required
                fullWidth
                id="username"
                label="Tên hiển thị (Username)"
                name="username"
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
              <TextField
                margin="normal"
                required
                fullWidth
                id="email"
                label="Địa chỉ Email"
                name="email"
                type="email"
                autoComplete="email"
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
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <TextField
                margin="normal"
                required
                fullWidth
                name="confirmPassword"
                label="Xác nhận mật khẩu"
                type="password"
                id="confirmPassword"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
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
                {submitting ? <CircularProgress size={24} color="inherit" /> : 'Đăng Ký'}
              </Button>

              <Box sx={{ textAlign: 'center', mt: 2 }}>
                <Typography variant="body2">
                  Đã có tài khoản?{' '}
                  <MuiLink component={Link} to="/login" underline="hover" fontWeight="bold">
                    Đăng nhập
                  </MuiLink>
                </Typography>
              </Box>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
};

export default RegisterPage;
