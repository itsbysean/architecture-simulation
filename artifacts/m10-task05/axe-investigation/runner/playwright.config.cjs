const { defineConfig, devices }=require('/Users/sean/Documents/projects/architecture-simulation/node_modules/@playwright/test');
module.exports=defineConfig({testDir:'/tmp/psim-m10-task05-axe/runner',testMatch:'legacy.spec.ts',fullyParallel:false,retries:0,workers:1,use:{baseURL:'http://127.0.0.1:4173',trace:'retain-on-failure'},projects:[{name:'firefox',use:{...devices['Desktop Firefox']}}]});
