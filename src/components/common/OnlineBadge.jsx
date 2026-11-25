import React from 'react';
import { Badge } from '@mui/material';
import { styled } from '@mui/material/styles';

// Styled Badge vòng tròn xanh hiển thị trạng thái online với hiệu ứng gợn sóng pulse
const StyledBadge = styled(Badge, {
  shouldForwardProp: (prop) => prop !== 'isOnline',
})(({ theme, isOnline }) => ({
  '& .MuiBadge-badge': {
    backgroundColor: isOnline ? '#44b700' : '#bdbdbd',
    color: isOnline ? '#44b700' : '#bdbdbd',
    boxShadow: `0 0 0 2px ${theme.palette.background.paper}`,
    '&::after': isOnline
      ? {
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          borderRadius: '50%',
          animation: 'ripple 1.2s infinite ease-in-out',
          border: '1px solid currentColor',
          content: '""',
        }
      : {},
  },
  '@keyframes ripple': {
    '0%': {
      transform: 'scale(.8)',
      opacity: 1,
    },
    '100%': {
      transform: 'scale(2.4)',
      opacity: 0,
    },
  },
}));

/**
 * Component OnlineBadge: Hiển thị vòng tròn xanh cho Avatar khi user đang Online
 * @param {boolean} isOnline - Trạng thái online của người dùng
 * @param {boolean} showOffline - Có hiển thị chấm xám khi offline hay không (mặc định false)
 * @param {React.ReactNode} children - Thường là component <Avatar />
 */
export const OnlineBadge = ({ isOnline, showOffline = false, children, ...props }) => {
  if (!isOnline && !showOffline) {
    return children;
  }

  return (
    <StyledBadge
      overlap="circular"
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      variant="dot"
      isOnline={isOnline}
      {...props}
    >
      {children}
    </StyledBadge>
  );
};

export default OnlineBadge;
