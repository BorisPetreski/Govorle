import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/mobile',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    browserName: 'chromium',
    channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge',
    headless: true,
    baseURL: 'http://127.0.0.1:5174',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {name:'small-phone',use:{viewport:{width:320,height:568},isMobile:true,hasTouch:true}},
    {name:'phone',use:{viewport:{width:375,height:667},isMobile:true,hasTouch:true}},
    {name:'tall-phone',use:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}},
    {name:'large-phone',use:{viewport:{width:412,height:915},isMobile:true,hasTouch:true}},
    {name:'landscape',use:{viewport:{width:844,height:390},isMobile:true,hasTouch:true}},
    {name:'desktop',use:{viewport:{width:1280,height:800}}},
  ],
  webServer: {
    command:'npm run dev -- --port 5174 --strictPort',
    url:'http://127.0.0.1:5174',
    reuseExistingServer:false,
    env:{VITE_SUPABASE_URL:'',VITE_SUPABASE_PUBLISHABLE_KEY:'',VITE_SUPABASE_ANON_KEY:''},
  },
});
