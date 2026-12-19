import { Grid2 } from '@mui/material'
import { useAtomValue } from 'jotai'
import { useTransition } from 'react'
import { filteredDownloadsState } from '../atoms/downloads'
import { useToast } from '../hooks/toast'
import { downloadTitle, isTerminal } from '../utils'
import { useRPC } from '../hooks/useRPC'
import { RPCResult } from '../types'
import DownloadCard from './DownloadCard'
import LoadingBackdrop from './LoadingBackdrop'

const DownloadsGridView: React.FC = () => {
  const downloads = useAtomValue(filteredDownloadsState)
  const { client } = useRPC()
  const { pushMessage } = useToast()

  const [isPending, startTransition] = useTransition()

  const stop = async (r: RPCResult) => isTerminal(r)
    ? await client.clear(r.id)
    : await client.kill(r.id)

  return (
    <>
      <LoadingBackdrop isLoading={isPending} />
      <Grid2 container spacing={{ xs: 2, md: 2 }} columns={{ xs: 4, sm: 8, md: 12, xl: 12 }} pt={2}>
        {
          downloads.map(download => (
            <Grid2 size={{ xs: 4, sm: 8, md: 6, xl: 4 }} key={download.id}>
              <DownloadCard
                download={download}
                onStop={() => startTransition(async () => {
                  await stop(download)
                })}
                onRetry={() => startTransition(async () => {
                  await client.retry(download.id)
                  pushMessage(`已重新提交「${downloadTitle(download)}」`, 'info')
                })}
                onCopy={() => pushMessage("复制 URL 到剪贴板", 'info')}
              />
            </Grid2>
          ))
        }
      </Grid2>
    </>
  )
}

export default DownloadsGridView