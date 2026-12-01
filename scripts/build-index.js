// Writes apps/apps-index.js for viewing the portal locally. The published site builds its own copy.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const outputFile = path.join(root, 'apps', 'apps-index.js');

import('./lib/site.mjs').then(async ({ collectSite }) => {
    const { index } = await collectSite(root);
    fs.writeFileSync(outputFile, index, 'utf8');
    console.log('Wrote apps/apps-index.js');
}).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
