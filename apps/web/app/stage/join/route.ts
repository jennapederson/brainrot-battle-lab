import {cookies} from 'next/headers'
import {redirect} from 'next/navigation'
import {isPresenterKey, PRESENTER_COOKIE} from '@/lib/presenter'

/** Open /stage/join?key=<PRESENTER_KEY> once on the presenter's phone. */
export async function GET(request: Request) {
  const key = new URL(request.url).searchParams.get('key') ?? undefined
  if (!isPresenterKey(key)) {
    return new Response('Wrong or missing presenter key', {status: 403})
  }
  ;(await cookies()).set(PRESENTER_COOKIE, key!, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })
  redirect('/')
}
