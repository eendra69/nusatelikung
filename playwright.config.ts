import { defineConfig } from '@playwright/test';
// Set GAME_URL to test a server that is already running elsewhere.
const url=process.env.GAME_URL||'http://127.0.0.1:5188';
export default defineConfig({
  testDir:'./tests',testMatch:'**/*.browser.spec.ts',workers:1,timeout:90000,
  use:{baseURL:url,trace:'retain-on-failure',screenshot:'only-on-failure',channel:'chromium'},
  webServer:process.env.GAME_URL?undefined:{command:'npm run dev',url,reuseExistingServer:true,timeout:20000},
  projects:[
    {name:'laptop',use:{viewport:{width:1440,height:900}}},
    {name:'phone-landscape',use:{viewport:{width:844,height:390},hasTouch:true,deviceScaleFactor:1,isMobile:true}},
  ],
});
