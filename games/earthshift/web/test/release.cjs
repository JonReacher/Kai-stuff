// The real standalone build on a local, network-isolated origin.
// A browser fixture can seed progress but has no access to game internals.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const key = 'earthshift.relay09.shift.v1';
const game = path.resolve(__dirname, '../../Earthshift.html');
const url = 'http://localhost/Earthshift.html';

function surfaceSave(scene) {
    // A commissioned Glasshouse and a landed shuttle. Exclude the idle
    // auxiliary breaker, RF choice, three terminal keys and momentary lock.
    const bytes = Buffer.alloc(44);
    const flags = 0x7fffffff & ~((1 << 3) | (1 << 12) | (7 << 20) | (1 << 27));
    bytes.writeUInt32LE(scene === 'Airlock' ? flags & ~(1 << 26) : flags, 0);
    bytes.writeUInt32LE(7, 4);
    bytes.writeUInt32LE(4, 8);
    bytes.writeFloatLE(0.65, 16);
    for (let i = 0; i < 6; ++i) bytes.writeInt32LE(i + 1, 20 + 4 * i);
    const shift = { point: Array.from(bytes), flight: 55, seen: 65535, survey: 63 };
    if (scene === 'Pip' || scene === 'Crew') {
        const crew = scene === 'Crew';
        shift.journey = [
            8.3,
            -5.76,
            2.03,
            93,
            1,
            crew ? 0 : 1,
            0,
            crew ? 7 : 0,
            ...(crew ? [5.34, -27.14, 2.87] : [8.3, -5.76, 2.03]),
            0.75,
            -0.54,
            -0.73,
            0.55,
            1.17,
            0.36,
        ];
        if (crew) shift.heard = 65535;
    }
    return shift;
}

async function launch(software = true, headless = true) {
    const executablePath =
        process.env.CHROMIUM_PATH || [chromium.executablePath(), '/usr/bin/chromium'].find(fs.existsSync);
    return chromium.launch({
        headless,
        executablePath,
        args: [
            '--disable-dev-shm-usage',
            ...(software ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : []),
        ],
    });
}

async function releasePage(browser, scene, options = {}) {
    if (!fs.existsSync(game)) throw Error('Build Earthshift.html first.');
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, ...options });
    const errors = [];
    page.setDefaultTimeout(60000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
    });
    await page.route('**/*', (route) => {
        if (route.request().url() === url) return route.fulfill({ path: game, contentType: 'text/html' });
        errors.push('Unexpected request ' + route.request().url().slice(0, 128));
        return route.abort();
    });
    await page.addInitScript(
        ({ key, save }) => {
            if (save && !localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
        },
        { key, save: scene === 'Dock' ? null : surfaceSave(scene) }
    );
    const saved = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), key);
    const open = async () => {
        await page.goto(url);
        await page.locator('[data-do=begin],#failure pre').first().waitFor();
        if (await page.locator('#failure').isVisible())
            throw Error(await page.locator('#failure').textContent());
    };
    const close = async (expectedError) => {
        await page.close();
        const unexpected = errors.filter((message) => !expectedError?.test(message));
        if (unexpected.length) throw Error(unexpected.join('\n'));
    };
    return { page, saved, open, close };
}
module.exports = { launch, releasePage, key };
