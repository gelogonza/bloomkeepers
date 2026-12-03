import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./tests/browser',use:{baseURL:'http://127.0.0.1:5173',viewport:{width:960,height:720},launchOptions:{args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader']}},webServer:{command:'npm run dev',url:'http://127.0.0.1:5173',reuseExistingServer:true}});
