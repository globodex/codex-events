import nitroHandler from '../../.output/server/index.mjs'
import { WorkerEntrypoint } from 'cloudflare:workers'

import {
  buildPublicCacheRequest,
  isPublicCacheableRequest
} from '../../shared/http/public-cache-topology.ts'

/**
 * The only entrypoint with Workers Cache enabled. It runs the existing Nitro
 * application and is reachable only through the uncached gateway below.
 */
export class PublicCache extends WorkerEntrypoint {
  fetch(request) {
    return nitroHandler.fetch(request, this.env, this.ctx)
  }
}

/**
 * The build tells browsers to keep everything under `/_nuxt/` for a year, and Cloudflare sends that
 * header with a "not found" answer too. A page that is opened while a deployment switches over can
 * ask for a script that is not there yet. A browser that kept that answer could not open the page
 * again, so the answer for a missing file must not be kept.
 */
function preventKeepingMissingBuildFile(request, response) {
  if (response.status !== 404 || !new URL(request.url).pathname.startsWith('/_nuxt/')) {
    return response
  }

  return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } })
}

/**
 * Every external request enters here. The default entrypoint is explicitly
 * uncached in Wrangler, so authorization and the public-route decision run on
 * every request before a cacheable inner call is possible.
 */
export default {
  ...nitroHandler,
  async fetch(request, env, ctx) {
    if (isPublicCacheableRequest(request)) {
      return ctx.exports.PublicCache.fetch(buildPublicCacheRequest(request))
    }

    return preventKeepingMissingBuildFile(request, await nitroHandler.fetch(request, env, ctx))
  }
}
