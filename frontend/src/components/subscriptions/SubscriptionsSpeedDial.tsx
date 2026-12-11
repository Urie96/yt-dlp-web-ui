import AddCircleIcon from '@mui/icons-material/AddCircle'
import { SpeedDial, SpeedDialAction, SpeedDialIcon } from '@mui/material'

type Props = {
  onOpen: () => void
}

const SubscriptionsSpeedDial: React.FC<Props> = ({ onOpen }) => {

  return (
    <SpeedDial
      // See HomeSpeedDial: the derived menu id must stay ASCII.
      ariaLabel="subscription-actions"
      FabProps={{ 'aria-label': '订阅操作' }}
      sx={{ position: 'absolute', bottom: 64, right: 24 }}
      icon={<SpeedDialIcon />}
    >
      <SpeedDialAction
        icon={<AddCircleIcon />}
        tooltipTitle={"新建订阅"}
        onClick={onOpen}
      />
    </SpeedDial>
  )
}

export default SubscriptionsSpeedDial