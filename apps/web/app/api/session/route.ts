import {connection} from 'next/server'
import {getStage} from '@/lib/session'

/** The stage view polls this; it must never be cached. */
export async function GET() {
  await connection()
  return Response.json(await getStage(), {headers: {'Cache-Control': 'no-store'}})
}
