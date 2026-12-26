// Run after `python3 web/build.py --test`. Requires Node, Playwright and Chromium.
// No server needed. --capture writes selected WebGL frames under build/.
'use strict';
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

async function run() {
    const build = path.resolve(__dirname, '../../build');
    const html = path.join(build, 'test.html');
    if (!fs.existsSync(html)) throw Error('Build the test page with python3 web/build.py --test first.');
    const capture = process.argv.includes('--capture');
    const executablePath =
        process.env.CHROMIUM_PATH || [chromium.executablePath(), '/usr/bin/chromium'].find(fs.existsSync);
    const browser = await chromium.launch({
        executablePath,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
    });
    try {
        const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
        const errors = [];
        page.on('pageerror', (error) => errors.push(error.message));
        page.on('console', (msg) => {
            if (msg.type() === 'error') errors.push(msg.text());
            if (msg.type() === 'log') console.log(msg.text());
        });
        // Serve the self-contained file entirely from memory and fail if the
        // two reactors, textures or any other assets try to use the network.
        const url = 'http://localhost/test.html';
        await page.route('**/*', (route) => {
            const request = route.request().url();
            if (request === url) return route.fulfill({ path: html, contentType: 'text/html' });
            if (request === 'http://localhost/favicon.ico') return route.fulfill({ status: 204 });
            errors.push('External request ' + request.slice(0, 120));
            return route.abort();
        });
        await page.goto(url);
        if (errors.length) throw Error(errors.join('\n'));
        const frames = await page.evaluate((capture) => window.runShiftTests(capture), capture);
        if (errors.length) throw Error(errors.join('\n'));
        if (capture) {
            const dir = path.join(build, 'web-frames');
            fs.mkdirSync(dir, { recursive: true });
            for (const { name, image } of frames) {
                fs.writeFileSync(path.join(dir, name + '.jpg'), Buffer.from(image.split(',')[1], 'base64'));
            }
            console.log('Saved ' + frames.length + ' renderer snapshots in ' + dir);
        }
        console.log('Browser shift tests passed with Chromium ' + browser.version());
    } finally {
        await browser.close();
    }
}
run().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
