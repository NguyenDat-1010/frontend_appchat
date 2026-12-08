import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Avatar,
  IconButton,
  Tooltip,
  Menu,
  MenuItem,
  ListItemIcon,
} from '@mui/material';
import AddCommentIcon from '@mui/icons-material/AddComment';
import GroupAddIcon from '@mui/icons-material/GroupAdd';
import LogoutIcon from '@mui/icons-material/Logout';
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import ConversationList from './ConversationList';
import CreateConversationModal from './CreateConversationModal';
import CreateGroupModal from './CreateGroupModal';
import OnlineBadge from '../common/OnlineBadge';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';

const Sidebar = ({ hiddenOnMobile }) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { socket } = useSocket();
  const [openDirectModal, setOpenDirectModal] = useState(false);
  const [openGroupModal, setOpenGroupModal] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);

  const handleOpenMenu = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleCloseMenu = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    handleCloseMenu();
    logout();
  };

  return (
    <Box
      sx={{
        width: { xs: '100%', md: 340 },
        flexShrink: 0,
        height: '100%',
        display: { xs: hiddenOnMobile ? 'none' : 'flex', md: 'flex' },
        flexDirection: 'column',
        borderRight: { xs: 0, md: '1px solid #e0e0e0' },
        backgroundColor: '#ffffff',
      }}
    >
      {/* Header Sidebar: Profile User và các nút hành động */}
      <Box
        sx={{
          p: { xs: 1, md: 1.5 },
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid #e0e0e0',
          backgroundColor: '#fafafa',
        }}
      >
        <Box
          onClick={() => navigate('/profile')}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: { xs: 1, md: 1.5 },
            minWidth: 0,
            overflow: 'hidden',
            cursor: 'pointer',
            p: 0.5,
            borderRadius: 1.5,
            transition: 'background-color 0.2s',
            '&:hover': { backgroundColor: 'rgba(0, 0, 0, 0.04)' },
          }}
        >
          <OnlineBadge isOnline={Boolean(socket?.connected)}>
            <Avatar src={user?.avatar} alt={user?.username} sx={{ width: 40, height: 40 }}>
              {user?.username?.charAt(0).toUpperCase()}
            </Avatar>
          </OnlineBadge>
          <Box sx={{ overflow: 'hidden' }}>
            <Typography variant="subtitle2" noWrap fontWeight="bold">
              {user?.username || 'Người dùng'}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap display="block">
              {user?.email}
            </Typography>
          </Box>
        </Box>

        <Box sx={{
          display: 'flex',
          alignItems: 'center',
          flexShrink: 0,
          '& > .MuiIconButton-root': { minWidth: { xs: 44, md: 'auto' }, minHeight: { xs: 44, md: 'auto' } },
        }}>
          <Tooltip title="Nhắn tin 1-1 mới">
            <IconButton size="small" onClick={() => setOpenDirectModal(true)} color="primary">
              <AddCommentIcon fontSize="small" />
            </IconButton>
          </Tooltip>

          <Tooltip title="Tạo nhóm chat mới">
            <IconButton size="small" onClick={() => setOpenGroupModal(true)} color="primary">
              <GroupAddIcon fontSize="small" />
            </IconButton>
          </Tooltip>

          <IconButton size="small" aria-label="Tùy chọn tài khoản" onClick={handleOpenMenu}>
            <MoreVertIcon fontSize="small" />
          </IconButton>

          <Menu
            anchorEl={anchorEl}
            open={Boolean(anchorEl)}
            onClose={handleCloseMenu}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          >
            <MenuItem
              onClick={() => {
                handleCloseMenu();
                navigate('/profile');
              }}
            >
              <ListItemIcon>
                <AccountCircleIcon fontSize="small" color="primary" />
              </ListItemIcon>
              <Typography>Hồ sơ cá nhân</Typography>
            </MenuItem>
            <MenuItem onClick={handleLogout}>
              <ListItemIcon>
                <LogoutIcon fontSize="small" color="error" />
              </ListItemIcon>
              <Typography color="error">Đăng xuất</Typography>
            </MenuItem>
          </Menu>
        </Box>
      </Box>

      {/* Danh sách hội thoại */}
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <ConversationList />
      </Box>

      {/* Modals tạo mới */}
      <CreateConversationModal
        open={openDirectModal}
        onClose={() => setOpenDirectModal(false)}
      />
      <CreateGroupModal
        open={openGroupModal}
        onClose={() => setOpenGroupModal(false)}
      />
    </Box>
  );
};

export default Sidebar;
