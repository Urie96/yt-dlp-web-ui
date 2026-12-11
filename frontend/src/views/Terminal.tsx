import { Container, Paper, Typography } from '@mui/material'
import LogTerminal from '../components/LogTerminal'

const Terminal: React.FC = () => {

  return (
    <Container maxWidth="xl" sx={{ mt: 4, mb: 4 }}>
      <Paper
        sx={{
          p: 2.5,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <Typography pb={2} variant="h5" component="h2">
          {"日志"}
        </Typography>
        <LogTerminal />
      </Paper>
    </Container >
  )
}

export default Terminal