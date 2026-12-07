import {defineCliConfig} from 'sanity/cli'

// Set in apps/studio/.env (copy .env.example). Only SANITY_STUDIO_* variables
// are bundled into the browser, so keep secrets out of this file's env.
const projectId = process.env.SANITY_STUDIO_PROJECT_ID
const dataset = process.env.SANITY_STUDIO_DATASET
if (!projectId || !dataset) {
  throw new Error(
    'Set SANITY_STUDIO_PROJECT_ID and SANITY_STUDIO_DATASET in apps/studio/.env (copy .env.example)',
  )
}

export default defineCliConfig({
  api: {projectId, dataset},
  // Deploys create or update the Studio at <host>.sanity.studio. If unset, deploy asks.
  studioHost: process.env.SANITY_STUDIO_HOSTNAME,
  deployment: {
    // The deployed Studio's application ID, so deploys don't ask for it. If unset, deploy asks.
    appId: process.env.SANITY_STUDIO_APP_ID,
    /**
     * Enable auto-updates for studios.
     * Learn more at https://www.sanity.io/docs/studio/latest-version-of-sanity#k47faf43faf56
     */
    autoUpdates: true,
  },
})
