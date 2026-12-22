import React, { createContext, useContext, useEffect, useState } from 'react';
import { Snackbar } from '@mui/material';
import { useSocket } from './SocketContext';
import { useAuth } from './AuthContext';
import CallSession from './callSession';
import CallWindow from '../components/chat/CallWindow';

const CallContext = createContext(null);
export const useCall = () => useContext(CallContext);

export function CallProvider({ children }) {
  const { readyConnection } = useSocket();
  const { user } = useAuth();
  const [call, setCall] = useState(null);
  const [notice, setNotice] = useState('');
  const [session] = useState(() => new CallSession(setCall, setNotice));

  useEffect(() => {
    const end = () => session.end();
    window.addEventListener('pagehide', end, true);
    return () => {
      window.removeEventListener('pagehide', end, true);
      end();
    };
  }, [session, user?._id]);

  useEffect(() => {
    if (readyConnection) return session.bind(readyConnection.socket);
  }, [session, readyConnection]);

  return (
    <CallContext.Provider value={{
      available: !!readyConnection && !call,
      start: (person, mode) => session.start(person, mode),
    }}>
      {children}
      {call && <CallWindow call={call} session={session} />}
      <Snackbar open={!!notice} message={notice} autoHideDuration={4000} onClose={() => setNotice('')} />
    </CallContext.Provider>
  );
}
