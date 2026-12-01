import http from 'node:http'
import https from 'node:https'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'

const apiProxyTarget = process.env.VITE_API_PROXY_TARGET ?? 'http://localhost:3001'
const apiProxy = {
  '/v1': {
    target: apiProxyTarget,
    changeOrigin: true,
  },
}

function previewApiProxy(target: string): Plugin {
  return {
    name: 'mgs-preview-api-proxy',
    configurePreviewServer(server) {
      server.middlewares.use((request, response, next) => {
        if (!request.url?.startsWith('/v1/')) {
          next()
          return
        }
        const upstream = new URL(request.url, target)
        const transport = upstream.protocol === 'https:' ? https : http
        const proxyRequest = transport.request(upstream, {
          method: request.method,
          headers: { ...request.headers, host: upstream.host },
        }, proxyResponse => {
          response.writeHead(proxyResponse.statusCode ?? 502, proxyResponse.headers)
          proxyResponse.pipe(response)
        })
        proxyRequest.on('error', () => {
          if (!response.headersSent) response.writeHead(502, { 'content-type': 'application/json' })
          response.end(JSON.stringify({ error: { message: 'The API proxy is unavailable.' } }))
        })
        request.pipe(proxyRequest)
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), previewApiProxy(apiProxyTarget)],
  server: {
    allowedHosts: ['host.docker.internal'],
    proxy: apiProxy,
  },
  preview: {
    allowedHosts: ['host.docker.internal'],
    proxy: apiProxy,
  },
  resolve: {
    alias: {
      '@mgs/gymnastics': new URL('./packages/gymnastics/src/index.ts', import.meta.url).pathname,
      '@mgs/contracts': new URL('./packages/contracts/src/index.ts', import.meta.url).pathname,
    },
  },
})
