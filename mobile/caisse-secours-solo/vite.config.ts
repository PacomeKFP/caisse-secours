import fs from 'node:fs'
import path from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf8'))

const SEED_DIR = path.resolve(__dirname, 'seed')
const SEED_FILES: Record<string, string> = {
  'clients.json': 'clients_2025-08-19-1.json',
  'transactions.json': 'CaisseSecours_Transactions_2026-09-06_12h11h03.json',
}

function seedStaticPlugin(): Plugin {
  return {
    name: 'seed-static',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0] ?? ''
        const match = url.match(/^\/seed\/([^/]+)$/)
        if (!match) return next()
        const file = SEED_FILES[match[1]]
        if (!file) return next()
        const fp = path.join(SEED_DIR, file)
        if (!fs.existsSync(fp)) return next()
        res.setHeader('Content-Type', 'application/json')
        fs.createReadStream(fp).pipe(res)
      })
    },
    closeBundle() {
      const dest = path.resolve(__dirname, 'dist/seed')
      fs.mkdirSync(dest, { recursive: true })
      for (const [outName, srcName] of Object.entries(SEED_FILES)) {
        fs.copyFileSync(path.join(SEED_DIR, srcName), path.join(dest, outName))
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), seedStaticPlugin()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
})
