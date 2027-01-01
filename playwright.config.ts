import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir:'./tests',testMatch:'**/*.browser.spec.ts',workers:1,timeout:90000,
  use:{baseURL:process.env.GAME_URL??'http://127.0.0.1:5188',trace:'retain-on-failure',screenshot:'only-on-failure',channel:'chromium'},
  webServer:{command:'npm run dev',url:'http://127.0.0.1:5188',reuseExistingServer:true,timeout:20000},
  projects:[
    {name:'laptop',use:{viewport:{width:1440,height:900}}},
    {name:'phone-landscape',use:{viewport:{width:844,height:390},hasTouch:true,deviceScaleFactor:1,isMobile:true}},
  ],
});
