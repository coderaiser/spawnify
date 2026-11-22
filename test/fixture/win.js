import {register} from 'node:module';
import process from 'node:process';
import {collectEvents} from './collect.js';

const {platform} = process;

register('./win32-loader.js', import.meta.url);

Object.defineProperty(process, 'platform', {
    value: 'win32',
});

const {default: spawnify} = await import('../../lib/spawnify.js');

Object.defineProperty(process, 'platform', {
    value: platform,
});

const [, , scenario] = process.argv;

const scenarios = {
    'cd-upper': () => spawnify('CD /tmp'),
    'volume': () => spawnify('c:'),
    'spawn': () => spawnify('echo hi'),
    'exec': () => spawnify('echo a | cat'),
};

const run = async () => {
    const result = await collectEvents(scenarios[scenario]());
    
    process.stdout.write(JSON.stringify(result));
};

await run();
