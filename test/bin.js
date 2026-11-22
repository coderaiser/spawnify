import {spawnSync} from 'node:child_process';
import process from 'node:process';
import {test} from 'supertape';

const bin = new URL('../bin/spawnify.js', import.meta.url).pathname;

const run = (...args) => spawnSync(process.execPath, [bin, ...args], {
    encoding: 'utf8',
});

test('spawnify: bin: no command: usage', (t) => {
    const {stdout} = run();
    
    t.equal(stdout, 'spawnify <command>\n');
    t.end();
});

test('spawnify: bin: command: data and closed', (t) => {
    const {stdout} = run('echo', 'hello');
    
    t.equal(stdout, 'hello\n\nclosed\n');
    t.end();
});

test('spawnify: bin: command: error', (t) => {
    const {stderr} = run('ls', '/nonexistent-spawnify-dir');
    
    t.match(stderr, 'No such file');
    t.end();
});
