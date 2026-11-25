import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';

ReactDOM.createRoot(document.getElementById('root')).render(
  // Không dùng React.StrictMode khi dev Socket.IO nếu không muốn mount 2 lần kết nối 2 socket đồng thời
  <App />
);
