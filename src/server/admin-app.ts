import { Sentry } from './sentry.js'
import { fastify, FastifyInstance, FastifyServerOptions } from 'fastify'
import fastifyMetrics from 'fastify-metrics'

export function build(opts: FastifyServerOptions = {}): FastifyInstance {
  const app = fastify(opts)
  if (Sentry) {
    Sentry.setupFastifyErrorHandler(app)
  }
  app.register(fastifyMetrics.default, {
    endpoint: '/metrics',
    routeMetrics: { enabled: false },
  })
  return app
}
