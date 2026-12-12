import { defineConfig, devices } from '@playwright/test';
import { E2E_BOARD_PIN } from './tests/e2e/builders/boardPin';

/**
 * The port the suite runs against. Default 3000 keeps the everyday flow
 * (reusing your running dev server) — but that reuse is also a trap: a dev
 * server started with real Square credentials serves real prices, and the
 * menu/shop specs then fail on live data instead of their fixtures. When one
 * is running, isolate the suite instead of killing your server:
 *
 *   PW_PORT=3210 npx playwright test
 *
 * which starts a private dev server on 3210 with the stubbed env below.
 */
const PORT = Number(process.env.PW_PORT ?? 3000);
const MOCK_FEEDS_PORT = Number(process.env.MOCK_FEEDS_PORT ?? PORT + 89);

export default defineConfig({
  testDir: './tests/e2e',
  // globalSetup compiles every route before the specs run, so no test should
  // absorb a cold compile. This is headroom for the odd slow one, not the
  // mechanism — see tests/e2e/globalSetup.ts.
  timeout: 60_000,
  globalSetup: './tests/e2e/globalSetup.ts',
  fullyParallel: true,
  // The shared next dev server compiles routes on demand; more workers
  // than this makes first-load timeouts flaky.
  workers: 2,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
    // Optional: a preinstalled Chromium (e.g. in a sandbox where the matching
    // Playwright browser can't be downloaded). Unset = Playwright's own.
    ...(process.env.PW_CHROMIUM_PATH
      ? { launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH } }
      : {}),
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
  {
    // Stand-in for Google Places and Instagram (tests/e2e/mockFeeds.mjs), so
    // feeds.spec.ts can check the automatic data path end to end.
    command: `node tests/e2e/mockFeeds.mjs`,
    url: `http://localhost:${MOCK_FEEDS_PORT}/health`,
    reuseExistingServer: !process.env.CI,
    env: { MOCK_FEEDS_PORT: String(MOCK_FEEDS_PORT) },
  },
  {
    command: `npm run dev -- --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    // A cold start against a purged .next takes noticeably longer than the
    // 120s default left room for on Windows.
    timeout: 180_000,
    // Stand-in Supabase config so /admin builds its client and issues requests
    // the specs can intercept. Next won't override vars already in the
    // environment, so these win over .env.local and no spec can reach the real
    // table. Every REST call is mocked in tests/e2e/builders/pages.ts anyway.
    env: {
      // Its own build folder, so these stand-ins can never overwrite the bundle
      // a running `npm run dev` is serving from `.next`.
      NEXT_DIST_DIR: '.next-e2e',
      NEXT_PUBLIC_SUPABASE_URL: 'https://e2e.supabase.test',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'e2e-anon-key',
      // The board has its own project (BusinessAgent); stub that pair too, or
      // the real one in .env.local would win for /admin.
      NEXT_PUBLIC_BOARD_SUPABASE_URL: 'https://e2e.supabase.test',
      NEXT_PUBLIC_BOARD_SUPABASE_ANON_KEY: 'e2e-anon-key',
      // A known PIN, so the gate is exercised rather than skipped (unset is
      // open in dev) and a real one in .env.local can't lock the specs out.
      ADMIN_BOARD_PIN: E2E_BOARD_PIN,
      // Square is deliberately left unconfigured so no spec can reach the real
      // catalog. /menu then renders its client fallback instead of prerendering
      // server-side, which is what lets each spec mock /api/menu with its own
      // fixture. Production, where Square is configured, renders it on the
      // server — that path is covered by the build's route table (● /[lang]/menu).
      SQUARE_ENVIRONMENT: 'sandbox',
      SQUARE_ACCESS_TOKEN: '',
      SQUARE_LOCATION_ID: '',
      // The Business Agent's feeds are configured, but every request goes to
      // the local stand-in (src/server/feedBase.ts honours this only outside a
      // production build). Real addresses in .env.local are overridden here.
      E2E_FEEDS_BASE: `http://localhost:${MOCK_FEEDS_PORT}`,
      // The Business Agent's details (hours, closures, address, contacts), Google reviews, Instagram posts and coffee club.
      BUSINESS_AGENT_DETAILS_URL: 'https://businesssagent.com/api/site/1/details',
      BUSINESS_AGENT_REVIEWS_URL: 'https://businesssagent.com/api/site/1/reviews',
      BUSINESS_AGENT_POSTS_URL: 'https://businesssagent.com/api/site/1/posts',
      BUSINESS_AGENT_CLUB_URL: 'https://businesssagent.com/api/site/1/club',
      BUSINESS_AGENT_JOBS_URL: 'https://businesssagent.com/api/site/1/jobs',
      // The subscribe popup's topics.
      BUSINESS_AGENT_TOPICS_URL: 'https://businesssagent.com/api/site/1/newsletter/topics',
      // Only the café TV's poster mode still reads Instagram itself (the stand-in too).
      INSTAGRAM_ACCESS_TOKEN: 'e2e-token',
      // A job application sent here goes nowhere: not to the real agent, not to the café's inbox.
      BUSINESS_AGENT_SITE_URL: 'off',
      SMTP_HOST: '',
    },
  },
  ],
});
