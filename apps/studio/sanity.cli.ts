import {defineCliConfig} from 'sanity/cli'

// Set in apps/studio/.env (copy .env.example). Only SANITY_STUDIO_* variables
// are bundled into the browser, so keep secrets out of this file's env.
const projectId = process.env.SANITY_STUDIO_PROJECT_ID
if (!projectId) throw new Error('Set SANITY_STUDIO_PROJECT_ID in apps/studio/.env (copy .env.example)')
const dataset = 'production'

export default defineCliConfig({
  api: {projectId, dataset},
  deployment: {
    // The deployed Studio's application ID, so later deploys don't ask for it.
    // Optional: the first `npm run studio:deploy` asks for a hostname and prints it.
    appId: process.env.SANITY_STUDIO_APP_ID,
    /**
     * Enable auto-updates for studios.
     * Learn more at https://www.sanity.io/docs/studio/latest-version-of-sanity#k47faf43faf56
     */
    autoUpdates: true,
  },
})
