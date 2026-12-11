import UpdateIcon from '@mui/icons-material/Update'
import { Box, Typography } from '@mui/material'

export default function NoSubscriptions() {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '50vh',
        gap: 1.5,
        color: 'text.secondary',
      }}
    >
      <UpdateIcon sx={{ fontSize: 72, opacity: 0.5 }} aria-hidden="true" />
      <Typography variant="h6" component="h2" fontWeight={500}>
        暂无订阅
      </Typography>
      <Typography variant="body2">
        点右上角的「新建订阅」添加一个定时下载任务
      </Typography>
    </Box>
  )
}
