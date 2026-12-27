const backend = process.env.RENDER_ORIGIN
if (!backend || !/^https:\/\/[a-z0-9.-]+$/i.test(backend)) {
  throw new Error('Set RENDER_ORIGIN to the Render HTTPS origin without a trailing slash')
}

export const config = {
  buildCommand: 'npm run build',
  outputDirectory: 'dist',
  rewrites: [
    { source: '/api/:path*', destination: backend + '/api/:path*' },
    { source: '/(.*)', destination: '/index.html' }
  ],
  headers: [
    { source: '/(.*)', headers: [
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' }
    ] }
  ]
}
