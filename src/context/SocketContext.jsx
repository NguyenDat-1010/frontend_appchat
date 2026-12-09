import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import axiosClient, { apiOrigin } from '../api/axiosClient';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { accessToken, user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [readyConnection, setReadyConnection] = useState(null);
  const [onlineUsers, setOnlineUsers] = useState([]); // Mảng các userId đang online
  const socketRef = useRef(null);

  useEffect(() => {
    // Chỉ khởi tạo kết nối socket khi người dùng đã đăng nhập thành công và có accessToken
    if (!accessToken || !user) {
      if (socketRef.current) {
        console.log('[Socket] Ngắt kết nối socket do user đăng xuất');
        socketRef.current.disconnect();
        socketRef.current = null;
        setSocket(null);
        setOnlineUsers([]);
      }
      return;
    }

    const socketUrl = apiOrigin || window.location.origin;
    console.log('[Socket] Đang khởi tạo kết nối tới:', socketUrl);

    // Gửi token qua handshake auth để middleware authSocket phía backend xác thực
    const newSocket = io(socketUrl, {
      auth: {
        token: `Bearer ${accessToken}`,
      },
      reconnection: true,
      reconnectionDelay: 2000,
    });

    socketRef.current = newSocket;
    setSocket(newSocket);
    let reconnectTimer;

    // Xử lý sự kiện khi kết nối thành công
    const handleReady = () => {
      console.log('[Socket] Kết nối thành công! Socket ID:', newSocket.id);
      setReadyConnection({ socket: newSocket, id: newSocket.id });

      // Hỏi server danh sách người dùng đang online (ack callback)
      newSocket.emit('user:online', (onlineList) => {
        if (Array.isArray(onlineList)) {
          console.log('[Socket] Danh sách user online ban đầu:', onlineList);
          setOnlineUsers(onlineList);
        }
      });
    };

    const handleDisconnect = (reason) => {
      setReadyConnection((current) => current?.socket === newSocket ? null : current);
      if (reason === 'io server disconnect') {
        reconnectTimer = setTimeout(() => newSocket.connect(), 2000);
      }
    };

    const handlePageHide = () => {
      clearTimeout(reconnectTimer);
      newSocket.disconnect();
    };

    const handlePageShow = (event) => {
      if (event.persisted) newSocket.connect();
    };

    // Xử lý sự kiện cập nhật trạng thái online/offline của bạn bè
    const handleUserStatus = (data) => {
      // data format: { userId, status, lastSeen }
      console.log('[Socket] Nhận trạng thái user thay đổi:', data);
      const { userId, status } = data;
      if (!userId) return;

      setOnlineUsers((prevList) => {
        const idStr = userId.toString();
        if (status === 'online') {
          // Thêm vào danh sách nếu chưa có
          if (!prevList.some((id) => id.toString() === idStr)) {
            return [...prevList, idStr];
          }
          return prevList;
        } else {
          // Xóa khỏi danh sách online khi user offline
          return prevList.filter((id) => id.toString() !== idStr);
        }
      });
    };

    // Xử lý lỗi kết nối
    const handleConnectError = async (error) => {
      console.error('[Socket] Lỗi kết nối Socket.IO:', error.message);
      if (error.data?.code === 'ACCESS_TOKEN_EXPIRED' && socketRef.current === newSocket) {
        try {
          // API interceptor refreshes the access token and AuthContext recreates the socket.
          await axiosClient.get('/api/auth/test_auth');
        } catch (refreshError) {
          console.warn('[Socket] Không thể làm mới phiên:', refreshError.message);
        }
      }
    };

    // Đăng ký các event listener
    newSocket.on('chat:ready', handleReady);
    newSocket.on('disconnect', handleDisconnect);
    newSocket.on('user:status', handleUserStatus);
    newSocket.on('connect_error', handleConnectError);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);

    // QUAN TRỌNG: Luôn cleanup listener và ngắt socket khi unmount hoặc token thay đổi
    return () => {
      console.log('[Socket] Cleanup: gỡ bỏ listeners và ngắt kết nối socket');
      newSocket.off('chat:ready', handleReady);
      newSocket.off('disconnect', handleDisconnect);
      newSocket.off('user:status', handleUserStatus);
      newSocket.off('connect_error', handleConnectError);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('pageshow', handlePageShow);
      clearTimeout(reconnectTimer);
      newSocket.disconnect();
      handleDisconnect();
      socketRef.current = null;
    };
  }, [accessToken, user]);

  const value = {
    socket,
    readyConnection,
    onlineUsers,
  };

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
};

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket phải được dùng bên trong SocketProvider');
  }
  return context;
};
