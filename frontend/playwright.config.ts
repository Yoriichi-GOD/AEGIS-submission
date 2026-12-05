import { defineConfig } from '@playwright/test';
export default defineConfig({
 testDir:'./tests',
 fullyParallel:false,
 workers:1,
 timeout:30000,
 expect:{timeout:8000},
 reporter:[['list'],['json',{outputFile:`${process.env.AEGIS_EVIDENCE_DIR??'../evidence/browser'}/frontend-test-results.json`}]],
 outputDir:'./test-results',
 use:{baseURL:process.env.AEGIS_URL??'http://127.0.0.1:62430',browserName:'chromium',channel:process.platform==='win32'?'msedge':undefined,viewport:{width:1440,height:900},trace:'retain-on-failure',screenshot:'only-on-failure'},
});
