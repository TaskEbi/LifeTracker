import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

/** Pictures of every screen with made-up data (tests/look), at phone and desktop size. */
export default defineConfig({
  ...base,
  testDir: 'tests/look',
  fullyParallel: true,
  projects: [
    { name: 'phone', use: { ...devices['iPhone 15'], browserName: 'webkit', deviceScaleFactor: 1.5 } },
    { name: 'desktop', use: { ...devices['Desktop Safari'], browserName: 'webkit', viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 } },
  ],
});
