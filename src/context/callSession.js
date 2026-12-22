import axiosClient from '../api/axiosClient';

const errors = {
  busy: 'Người dùng đang bận.',
  offline: 'Người dùng không trực tuyến.',
  rate: 'Vui lòng đợi vài giây trước khi gọi lại.',
  invalid: 'Không thể gọi trong hội thoại này.',
  missed: 'Không có người trả lời.',
  rejected: 'Cuộc gọi bị từ chối.',
  failed: 'Không kết nối được cuộc gọi.',
  cancelled: 'Cuộc gọi đã hủy.',
  taken: 'Đã nhận ở cửa sổ khác.',
};

const stopTracks = stream => stream?.getTracks().forEach(track => track.stop());

export default class CallSession {
  constructor(render, notify) {
    this.render = render;
    this.notify = notify;
  }

  update(changes) {
    Object.assign(this.call, changes);
    this.render({ ...this.call });
  }

  close(reason) {
    const call = this.call;
    if (!call) return;
    this.call = null;
    call.resumePreparation?.();
    clearTimeout(call.mediaTimer);
    clearTimeout(call.signalTimer);
    call.pc?.close();
    stopTracks(call.local);
    stopTracks(call.remote);
    this.render(null);
    if (errors[reason]) this.notify(errors[reason]);
  }

  end(failed = false) {
    const call = this.call;
    if (!call) return;
    if (call.callId && this.socket?.connected) {
      const event = call.incoming && !call.token ? 'call:reject' : 'call:end';
      this.socket.emit(event, { callId: call.callId, failed });
    }
    this.close(failed ? 'failed' : null);
  }

  async start({ _id: conversationId, name, avatar }, mode) {
    if (this.call || !this.socket?.connected) return;
    const call = this.call = { conversationId, name, avatar, mode, candidates: [] };
    this.update({ phase: 'preparing' });
    if (!await this.prepare(call)) return;
    const socket = this.socket;
    try {
      const result = await socket.timeout(8000).emitWithAck('call:invite', { conversationId, mode });
      if (this.call !== call) {
        if (result.callId && socket.connected) socket.emit('call:end', { callId: result.callId });
        return;
      }
      if (result.error) return this.close(result.error);
      this.update({ ...result, phase: 'ringing' });
    } catch {
      if (this.call === call) this.close('failed');
    }
  }

  async accept() {
    const call = this.call;
    if (call?.phase !== 'incoming') return;
    this.update({ phase: 'preparing' });
    if (!await this.prepare(call)) return;
    try {
      const result = await this.socket.timeout(5000).emitWithAck('call:accept', { callId: call.callId });
      if (this.call !== call) return;
      if (result.error) return this.close(result.error);
      this.update({ ...result, phase: 'connecting' });
    } catch {
      if (this.call === call) this.end(true);
    }
  }

  async prepare(call) {
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
        throw new Error('Cần trình duyệt hỗ trợ WebRTC và HTTPS hoặc localhost.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: call.mode === 'video' });
      if (this.call !== call) {
        stopTracks(stream);
        return false;
      }
      this.update({ local: stream });
      const { data } = await axiosClient.get('/api/calls/ice-servers', { timeout: 8000 });
      if (this.call !== call) return false;
      // Refreshing the access token during the ICE request replaces the socket.
      if (!this.socket?.connected) {
        await new Promise(resolve => { call.resumePreparation = resolve; });
        if (this.call !== call) return false;
      }
      const pc = call.pc = new RTCPeerConnection({ iceServers: data.iceServers });
      stream.getTracks().forEach(track => pc.addTrack(track, stream));
      pc.ontrack = event => {
        if (this.call === call) this.update({ remote: event.streams[0] });
      };
      pc.onicecandidate = ({ candidate }) => {
        if (this.call === call && candidate && this.socket?.connected) {
          this.socket.emit('call:ice', { callId: call.callId, candidate: candidate.toJSON() });
        }
      };
      pc.onconnectionstatechange = () => {
        if (this.call !== call) return;
        if (pc.connectionState === 'connected') {
          clearTimeout(call.mediaTimer);
          this.socket?.emit('call:connected', { callId: call.callId });
        } else if (pc.connectionState === 'failed') {
          this.end(true);
        } else if (pc.connectionState === 'disconnected') {
          clearTimeout(call.mediaTimer);
          call.mediaTimer = setTimeout(() => this.call === call && this.end(true), 10000);
        }
      };
      return true;
    } catch (error) {
      if (this.call !== call) return false;
      this.end(true);
      const devices = call.mode === 'video' ? 'micro và camera' : 'micro';
      this.notify(error.name === 'NotAllowedError' ? 'Hãy cấp quyền ' + devices + ' để gọi.'
        : !call.local ? 'Không thể mở ' + devices + '. Kiểm tra thiết bị và kết nối HTTPS.' : errors.failed);
      return false;
    }
  }

  async signal(type, data) {
    const call = this.call;
    if (!call?.pc || data.callId !== call.callId) return;
    const { pc, callId } = call;
    try {
      if (type === 'ice') {
        if (!pc.remoteDescription) call.candidates.push(data.candidate);
        else await pc.addIceCandidate(data.candidate);
        return;
      }
      if (type === 'connected') {
        this.update({ phase: 'connected', started: Date.now() });
        return;
      }
      if (type === 'accept') {
        this.update({ phase: 'connecting' });
      } else {
        await pc.setRemoteDescription({ type, sdp: data.sdp });
        for (const candidate of call.candidates.splice(0)) await pc.addIceCandidate(candidate);
        if (type === 'answer') return;
      }
      await pc.setLocalDescription();
      if (this.call === call) {
        this.socket?.emit('call:' + pc.localDescription.type, { callId, sdp: pc.localDescription.sdp });
      }
    } catch {
      if (this.call === call) this.end(true);
    }
  }

  bind(socket) {
    this.socket = socket;
    const listeners = {
      incoming: data => {
        if (this.call && !this.call.callId && !this.call.incoming) this.close('busy');
        if (this.call) return;
        this.call = { ...data, candidates: [], incoming: true };
        this.update({ phase: 'incoming' });
      },
      end: data => {
        if (this.call?.callId === data.callId) this.close(data.reason);
      },
    };
    for (const type of ['accept', 'offer', 'answer', 'ice', 'connected']) {
      listeners[type] = data => this.signal(type, data);
    }
    for (const [type, fn] of Object.entries(listeners)) socket.on('call:' + type, fn);
    const call = this.call;
    if (call?.phase === 'preparing' && !call.token) {
      clearTimeout(call.signalTimer);
      call.resumePreparation?.();
    }
    if (call?.token) {
      socket.emit('call:resume', { callId: call.callId, token: call.token }, ok => {
        if (this.call !== call || this.socket !== socket) return;
        if (!ok) return this.close('failed');
        clearTimeout(call.signalTimer);
        if (call.pc.connectionState === 'connected') socket.emit('call:connected', { callId: call.callId });
      });
    }
    return () => {
      for (const [type, fn] of Object.entries(listeners)) socket.off('call:' + type, fn);
      this.socket = null;
      const pending = this.call;
      if (!pending) return;
      if (!pending.token && pending.phase !== 'preparing') return this.close();
      clearTimeout(pending.signalTimer);
      pending.signalTimer = setTimeout(() => this.call === pending && this.close('failed'), 10000);
    };
  }
}
