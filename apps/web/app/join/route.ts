import {cookies} from 'next/headers'
import {redirect} from 'next/navigation'
import {isHostKey, HOST_COOKIE} from '@/lib/host'

/** Open /join?key=<HOST_KEY> once on the host's phone. */
export async function GET(request: Request) {
  const key = new URL(request.url).searchParams.get('key') ?? undefined
  if (!isHostKey(key)) {
    return new Response('Wrong or missing host key', {status: 403})
  }
  ;(await cookies()).set(HOST_COOKIE, key!, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })
  redirect('/')
}
