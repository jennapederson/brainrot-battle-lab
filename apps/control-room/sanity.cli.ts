import {defineCliConfig} from 'sanity/cli'

// Set in apps/control-room/.env (copy .env.example).
const organizationId = process.env.SANITY_APP_ORGANIZATION_ID
if (!organizationId) {
  throw new Error('Set SANITY_APP_ORGANIZATION_ID in apps/control-room/.env (copy .env.example)')
}

export default defineCliConfig({
  app: {
    // Name shown in the Sanity Dashboard.
    title: 'Battle Control Room',
    organizationId,
    entry: './src/App.tsx',
  },
})
