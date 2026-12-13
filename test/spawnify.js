import {realpathSync} from 'node:fs';
import {homedir} from 'node:os';
import {EventEmitter, once} from 'node:events';
import {PassThrough} from 'node:stream';
import process from 'node:process';
import {setImmediate} from 'node:timers/promises';
import {test} from 'supertape';
import {tryCatch} from 'try-catch';
import spawnify from '../lib/spawnify.js';
import {
    run,
    collectEvents,
    createInstance,
} from './fixture/run.js';

const root = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const real = realpathSync;

const createChild = () => Object.assign(new EventEmitter(), {
    stdin: new PassThrough(),
    stdout: new PassThrough(),
    stderr: new PassThrough(),
});

test('spawnify: spawn: data', async (t) => {
    const {data} = await run('echo hello');
    const result = data;
    const expected = ['hello\n'];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: spawn: start', async (t) => {
    const {started} = await run('echo hello');
    
    t.ok(started);
    t.end();
});

test('spawnify: exec: symbol', async (t) => {
    const {data} = await run('echo hello | cat');
    const result = data;
    const expected = ['hello\n'];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: exec: leading space', async (t) => {
    const {data} = await run(' echo hello');
    const result = data;
    const expected = ['hello\n'];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: cwd: default is process.cwd', async (t) => {
    const {data} = await run('pwd');
    const result = real(data[0].trim());
    const expected = real(process.cwd());
    
    t.equal(result, expected);
    t.end();
});

test('spawnify: cwd: tilde is home', async (t) => {
    const {data} = await run('pwd', {
        cwd: '~',
    });
    
    const result = real(data[0].trim());
    const expected = real(homedir());
    
    t.equal(result, expected);
    t.end();
});

test('spawnify: command: empty', (t) => {
    const [error] = tryCatch(spawnify, '');
    
    t.equal(error.message, 'command could not be empty!');
    t.end();
});

test('spawnify: stderr: emits error', async (t) => {
    const {errors} = await run('ls /nonexistent-spawnify-dir');
    const [result] = errors;
    
    t.match(result, 'No such file');
    t.end();
});

test('spawnify: unknown command: ENOENT', async (t) => {
    const {errors} = await run('spawnify-no-such-command');
    const [result] = errors;
    
    t.match(result, 'ENOENT');
    t.end();
});

test('spawnify: stdio ignore: no streams', async (t) => {
    const {started, data} = await run('echo hello', {
        stdio: 'ignore',
    });
    
    const result = [started, data];
    
    const expected = [
        true,
        [],
    ];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: write and kill', async (t) => {
    const spawn = spawnify('cat');
    const result = collectEvents(spawn);
    
    await once(spawn, 'start');
    spawn.write('hello\n');
    await once(spawn, 'data');
    spawn.kill();
    const {data} = await result;
    const expected = ['hello\n'];
    
    t.deepEqual(data, expected);
    t.end();
});

test('spawnify: kill: signal', async (t) => {
    const spawn = spawnify('cat');
    const result = collectEvents(spawn);
    
    await once(spawn, 'start');
    spawn.kill('SIGKILL');
    const {errors} = await result;
    const expected = [];
    
    t.deepEqual(errors, expected);
    t.end();
});

test('spawnify: _set: unknown type', (t) => {
    const instance = createInstance();
    const [error] = tryCatch(() => instance._set('unknown', 'ls', {}));
    
    t.equal(error.message, 'type could be exec or spawn only!');
    t.end();
});

test('spawnify: _set: spawn throws: error close exit', (t) => {
    const instance = createInstance();
    const events = [];
    
    instance.on('error', () => events.push('error'));
    instance.on('close', () => events.push('close'));
    instance.on('exit', () => events.push('exit'));
    
    instance._set('spawn', 'ls', {
        uid: 'not-a-number',
    });
    const result = events;
    const expected = ['error', 'close', 'exit'];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: _set: exec throws: error', (t) => {
    const instance = createInstance();
    const errors = [];
    
    instance.on('error', (error) => errors.push(error.code));
    
    instance._set('exec', 'ls', {
        uid: 'not-a-number',
    });
    const result = errors;
    const expected = ['ERR_INVALID_ARG_TYPE'];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: _set: ENOTDIR: adds cwd to message', (t) => {
    const instance = createInstance();
    const errors = [];
    let calls = 0;
    
    instance.on('error', (error) => errors.push(error.message));
    
    instance._set('spawn', 'ls', {
        get cwd() {
            if (!calls++)
                throw Object.assign(Error('not a dir'), {
                    code: 'ENOTDIR',
                });
            
            return '/some/dir';
        },
    });
    const result = errors;
    const expected = ['not a dir: /some/dir\n'];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: _emit: no listeners: ignored', (t) => {
    const instance = createInstance();
    const [error] = tryCatch(() => instance._emit('data', 'hello'));
    
    t.notOk(error);
    t.end();
});

test('spawnify: _emit: empty event', (t) => {
    const instance = createInstance();
    const [error] = tryCatch(() => instance._emit(''));
    
    t.equal(error.message, 'event could not be empty!');
    t.end();
});

test('spawnify: _emit: EACCES: close and exit', (t) => {
    const instance = createInstance();
    const events = [];
    
    instance.on('error', () => events.push('error'));
    instance.on('close', () => events.push('close'));
    instance.on('exit', () => events.push('exit'));
    
    instance._emit('error', Object.assign(Error('denied'), {
        code: 'EACCES',
    }));
    const result = events;
    const expected = ['error', 'close', 'exit'];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: _emit: EACCES: without close and exit listeners', (t) => {
    const instance = createInstance();
    const events = [];
    
    instance.on('error', () => events.push('error'));
    
    instance._emit('error', Object.assign(Error('denied'), {
        code: 'EACCES',
    }));
    const result = events;
    const expected = ['error'];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: _emit: other code: only error', (t) => {
    const instance = createInstance();
    const events = [];
    
    instance.on('error', () => events.push('error'));
    instance.on('close', () => events.push('close'));
    
    instance._emit('error', Object.assign(Error('boom'), {
        code: 'EPERM',
    }));
    const result = events;
    const expected = ['error'];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: _setListeners: no child', (t) => {
    const instance = createInstance();
    const [error] = tryCatch(() => instance._setListeners());
    
    t.equal(error.message, 'child could not be empty!');
    t.end();
});

test('spawnify: _setListeners: stdin error', (t) => {
    const instance = createInstance();
    const child = createChild();
    const errors = [];
    
    instance.on('error', (error) => errors.push(error.message));
    instance._setListeners(child);
    
    child.stdin.emit('error', Error('stdin'));
    const result = errors;
    const expected = ['stdin\n'];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: _setListeners: stdout error', (t) => {
    const instance = createInstance();
    const child = createChild();
    const errors = [];
    
    instance.on('error', (error) => errors.push(error.message));
    instance._setListeners(child);
    
    child.stdout.emit('error', Error('stdout'));
    const result = errors;
    const expected = ['stdout\n'];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: _setListeners: stderr error', (t) => {
    const instance = createInstance();
    const child = createChild();
    const errors = [];
    
    instance.on('error', (error) => errors.push(error.message));
    instance._setListeners(child);
    
    child.stderr.emit('error', Error('stderr'));
    const result = errors;
    const expected = ['stderr\n'];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: _setListeners: child error', (t) => {
    const instance = createInstance();
    const child = createChild();
    const errors = [];
    
    instance.on('error', (error) => errors.push(error.message));
    instance._setListeners(child);
    
    child.emit('error', Error('child'));
    const result = errors;
    const expected = ['child\n'];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: _setListeners: stdout data', async (t) => {
    const instance = createInstance();
    const child = createChild();
    const data = [];
    const push = data.push.bind(data);
    
    instance.on('data', push);
    instance._setListeners(child);
    
    child.stdout.write('hello');
    await setImmediate();
    const result = data;
    const expected = ['hello'];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: _setListeners: stderr data', async (t) => {
    const instance = createInstance();
    const child = createChild();
    const errors = [];
    
    instance.on('error', (error) => errors.push(error.message));
    instance._setListeners(child);
    
    child.stderr.write('oops');
    await setImmediate();
    const result = errors;
    const expected = ['oops'];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: _setListeners: exit and close', (t) => {
    const instance = createInstance();
    const child = createChild();
    const events = [];
    
    instance.on('exit', () => events.push('exit'));
    instance.on('close', () => events.push('close'));
    instance._setListeners(child);
    
    child.emit('exit');
    child.emit('close');
    const result = events;
    const expected = ['exit', 'close'];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: cd: absolute path', async (t) => {
    const {paths, errors} = await run('cd /tmp');
    const result = [paths, errors];
    
    const expected = [
        ['/tmp'],
        [],
    ];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: cd: without arguments goes home', async (t) => {
    const {paths} = await run('cd', {
        cwd: '/tmp',
    });
    
    const result = real(paths[0].replace(/^~/, homedir()));
    const expected = real(homedir());
    
    t.equal(result, expected);
    t.end();
});

test('spawnify: cd: relative path', async (t) => {
    const {paths, errors} = await run('cd test', {
        cwd: root,
    });
    
    const result = [paths, errors];
    
    const expected = [
        [`${root}/test`],
        [],
    ];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: cd: and command', async (t) => {
    const {data, paths} = await run('cd /tmp && echo hi');
    const result = [data, paths];
    
    const expected = [
        ['hi\n'],
        ['/tmp'],
    ];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: cd: quoted path', async (t) => {
    const {paths} = await run('cd "/tmp"');
    const result = paths;
    const expected = ['/tmp'];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: cd: not exist: error and no path', async (t) => {
    const {paths, errors} = await run('cd /nonexistent-spawnify-dir');
    const result = [paths, errors.length > 0];
    
    const expected = [
        [],
        true,
    ];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: cd: wildcard', async (t) => {
    const {paths, errors} = await run('cd /tm*');
    const result = [paths.length, errors];
    
    const expected = [
        1,
        [],
    ];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: cd: wildcard: nothing found', async (t) => {
    const {paths, errors} = await run('cd /nonexistent-spawnify-*');
    const result = [paths, errors.length > 0];
    
    const expected = [
        [],
        true,
    ];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: cd: wildcard: pattern is too long', async (t) => {
    const pattern = '?'.repeat(70_000);
    const {paths, errors} = await run(`cd /${pattern}`);
    const result = [paths, errors.length > 0];
    
    const expected = [
        [],
        true,
    ];
    
    t.deepEqual(result, expected);
    t.end();
});

test('spawnify: _getFirstWord: not a string', (t) => {
    const instance = createInstance();
    const result = instance._getFirstWord(5);
    
    t.equal(result, 5);
    t.end();
});

test('spawnify: _getFirstWord: quoted', (t) => {
    const instance = createInstance();
    const result = instance._getFirstWord('"my dir"');
    
    t.equal(result, 'my dir');
    t.end();
});

test('spawnify: _getFirstWord: empty quotes', (t) => {
    const instance = createInstance();
    const result = instance._getFirstWord('""');
    
    t.equal(result, '""');
    t.end();
});

test('spawnify: _getFirstWord: stops at space', (t) => {
    const instance = createInstance();
    const result = instance._getFirstWord('dir ls');
    
    t.equal(result, 'dir');
    t.end();
});

test('spawnify: _getFirstWord: stops at &&', (t) => {
    const instance = createInstance();
    const result = instance._getFirstWord('dir&&ls');
    
    t.equal(result, 'dir');
    t.end();
});

test('spawnify: _getFirstWord: stops at semicolon', (t) => {
    const instance = createInstance();
    const result = instance._getFirstWord('dir;ls');
    
    t.equal(result, 'dir');
    t.end();
});

test('spawnify: _getFirstWord: stops at pipe', (t) => {
    const instance = createInstance();
    const result = instance._getFirstWord('dir|cat');
    
    t.equal(result, 'dir');
    t.end();
});

test('spawnify: _getFirstWord: quoted with tail', (t) => {
    const instance = createInstance();
    const result = instance._getFirstWord('"my dir" && ls');
    
    t.equal(result, 'my dir');
    t.end();
});

test('spawnify: _getFirstWord: word', (t) => {
    const instance = createInstance();
    const result = instance._getFirstWord('dir');
    
    t.equal(result, 'dir');
    t.end();
});
