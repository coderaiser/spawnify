import {spawnSync} from 'node:child_process';
import process from 'node:process';
import {test} from 'supertape';

const script = new URL('./fixture/win.js', import.meta.url).pathname;
const fakeBin = new URL('./fixture/bin', import.meta.url).pathname;

const run = (scenario) => {
    const {stdout} = spawnSync(process.execPath, [script, scenario], {
        encoding: 'utf8',
        env: {
            ...process.env,
            PATH: `${fakeBin}:${process.env.PATH}`,
        },
    });
    
    return JSON.parse(stdout);
};

test('spawnify: windows: cd: upper case', (t) => {
    const {paths, errors} = run('cd-upper');
    const result = [paths, errors];
    
    const expected = [
        ['/tmp'],
        [],
    ];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: windows: volume: changes directory', (t) => {
    const {errors} = run('volume');
    
    t.ok(errors.length);
    t.end();
});

test('spawnify: windows: spawn: runs with cmd /C', (t) => {
    const {data} = run('spawn');
    const result = data;
    const expected = ['hi\n'];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: windows: exec: runs with cmd /C', (t) => {
    const {data} = run('exec');
    const result = data;
    const expected = ['a\n'];
    
    t.deepEqual(result, expected);
    t.end();
});
