import type {Metadata} from 'next'
import {StageView} from '@/components/StageView'

export const metadata: Metadata = {title: 'Stage · Brainrot Battle Lab'}

/** The projected view. Polls /api/session; the presenter's phone drives it. */
export default function StagePage() {
  return <StageView />
}
