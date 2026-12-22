import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Avatar, Box, Button, IconButton, Tooltip, Typography } from '@mui/material';
import Call from '@mui/icons-material/Call';
import CallEnd from '@mui/icons-material/CallEnd';
import Mic from '@mui/icons-material/Mic';
import MicOff from '@mui/icons-material/MicOff';
import Videocam from '@mui/icons-material/Videocam';
import VideocamOff from '@mui/icons-material/VideocamOff';
import OpenInFull from '@mui/icons-material/OpenInFull';
import CloseFullscreen from '@mui/icons-material/CloseFullscreen';

function Media({ stream, local, sx }) {
  const ref = useRef(null);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    const video = ref.current;
    video.srcObject = stream;
    video.play().catch(() => { if (video.srcObject === stream) setBlocked(true); });
    return () => { video.srcObject = null; };
  }, [stream]);
  return (
    <>
      <Box component="video" ref={ref} muted={!!local} playsInline autoPlay sx={sx} />
      {blocked && <Button sx={{ position: 'absolute', top: 60, zIndex: 2 }} variant="contained"
        onClick={() => ref.current.play().then(() => setBlocked(false)).catch(() => {})}>
        Phát cuộc gọi
      </Button>}
    </>
  );
}

function Control({ label, icon, onClick, color = '#ffffff32' }) {
  return (
    <Tooltip title={label} PopperProps={{ disablePortal: true }}>
      <IconButton aria-label={label} onClick={onClick}
        sx={{ color: 'white', bgcolor: color, width: 44, height: 44, '&:hover': { bgcolor: color, filter: 'brightness(1.2)' } }}>
        {icon}
      </IconButton>
    </Tooltip>
  );
}

function Duration({ started }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [started]);
  return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
}

export default function CallWindow({ call, session }) {
  const { name, avatar, phase, local, remote, started } = call;
  const [mini, setMini] = useState(false);
  const dialog = useRef(null);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const video = call.mode === 'video';
  const incoming = phase === 'incoming';
  const labels = {
    incoming: video ? 'Cuộc gọi video đến' : 'Cuộc gọi thoại đến',
    preparing: 'Đang chuẩn bị…', ringing: 'Đang gọi…', connecting: 'Đang kết nối…',
  };

  useLayoutEffect(() => {
    const el = dialog.current;
    if (mini) el.show();
    else el.showModal();
    return () => el.close();
  }, [mini]);

  useEffect(() => {
    if (!incoming || !window.AudioContext) return;
    const audio = new AudioContext();
    const ring = () => {
      if (audio.state !== 'running') return;
      const tone = audio.createOscillator();
      const volume = audio.createGain();
      volume.gain.value = 0.08;
      tone.frequency.value = 660;
      tone.frequency.setValueAtTime(880, audio.currentTime + 0.25);
      tone.connect(volume).connect(audio.destination);
      tone.start();
      tone.stop(audio.currentTime + 0.55);
    };
    audio.resume().then(ring).catch(() => {});
    const timer = setInterval(ring, 2000);
    return () => { clearInterval(timer); audio.close(); };
  }, [incoming]);

  return (
    <Box component="dialog" ref={dialog} aria-label={labels[phase] || 'Đang gọi'}
      onCancel={event => event.preventDefault()} sx={{
        display: 'grid', gridTemplateRows: 'auto minmax(0, 1fr) auto', gridTemplateColumns: '100%',
        position: 'fixed', zIndex: 1350, p: 0, border: 0, overflow: 'hidden', boxShadow: 12,
        inset: mini ? 'auto 12px 86px auto' : 0, m: mini ? 0 : 'auto',
        '&::backdrop': { bgcolor: 'rgba(0,0,0,.6)' },
        background: 'linear-gradient(155deg,#173b58,#101828 75%)', color: 'white',
        width: mini ? 'min(260px, 94vw)' : { xs: '100vw', sm: video ? 720 : 380 },
        height: mini ? 200 : { xs: '100dvh', sm: video ? 520 : 420 },
        maxWidth: mini ? '94vw' : { xs: '100vw', sm: '94vw' },
        maxHeight: mini ? '70dvh' : { xs: '100dvh', sm: '95dvh' },
        borderRadius: mini ? 4 : { xs: 0, sm: 5 },
      }}>
      <Box component="header" sx={{
        position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexDirection: mini ? 'row' : 'column', gap: mini ? 1 : 0,
        minHeight: 48, pl: mini ? 1.5 : 7, pr: 7, py: mini ? 0 : 1,
        pt: mini ? 0 : 'max(8px, env(safe-area-inset-top))',
      }}>
        <Typography noWrap sx={{ maxWidth: '100%', fontWeight: 600 }}>{name}</Typography>
        <Typography variant="body2" role="status" sx={{ flexShrink: 0, color: '#c8dded', fontVariantNumeric: 'tabular-nums' }}>
          {started ? <Duration started={started} /> : labels[phase]}
        </Typography>
        {!incoming && <Box sx={{ position: 'absolute', right: 8 }}>
          <Control label={mini ? 'Phóng to' : 'Thu nhỏ'} icon={mini ? <OpenInFull /> : <CloseFullscreen />}
            onClick={() => setMini(!mini)} />
        </Box>}
      </Box>
      <Box sx={{ position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center',
        justifyContent: 'center', bgcolor: video && remote ? '#080e18' : 'transparent' }}>
        {remote && <Media stream={remote} sx={{
          position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain',
          visibility: video ? 'visible' : 'hidden',
        }} />}
        {(!video || !remote) && <Avatar src={avatar} alt={name}
          sx={{ width: mini ? 60 : 108, height: mini ? 60 : 108, fontSize: 36 }}>{name?.[0]}</Avatar>}
        {video && local && !cameraOff && <Media local stream={local} sx={{
          position: 'absolute', right: mini ? 6 : 12, top: mini ? 6 : 12, width: mini ? 52 : '22%', maxHeight: '33%',
          borderRadius: 2, transform: 'scaleX(-1)', objectFit: 'cover', boxShadow: 3,
        }} />}
      </Box>
      <Box component="footer" sx={{ display: 'flex', justifyContent: 'center',
        gap: mini ? 1 : 2, py: mini ? 0.75 : 1.5, pb: mini ? 0.75 : 'max(12px, env(safe-area-inset-bottom))' }}>
        {incoming && <Control label="Nhận cuộc gọi" icon={video ? <Videocam /> : <Call />}
          color="#16834b" onClick={() => session.accept()} />}
        {local && <Control label={muted ? 'Bật micro' : 'Tắt micro'} icon={muted ? <MicOff /> : <Mic />}
          onClick={() => {
            local.getAudioTracks().forEach(track => { track.enabled = muted; });
            setMuted(!muted);
          }} />}
        {video && local && <Control label={cameraOff ? 'Bật camera' : 'Tắt camera'}
          icon={cameraOff ? <VideocamOff /> : <Videocam />} onClick={() => {
            local.getVideoTracks().forEach(track => { track.enabled = cameraOff; });
            setCameraOff(!cameraOff);
          }} />}
        <Control label={incoming ? 'Từ chối' : 'Kết thúc'} icon={<CallEnd />} color="#dc3545"
          onClick={() => session.end()} />
      </Box>
    </Box>
  );
}
