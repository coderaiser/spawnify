import {EventEmitter} from 'node:events';
import spawnify from '../../lib/spawnify.js';
import {collectEvents} from './collect.js';

export const run = (command, options) => {
    const spawn = spawnify(command, options);
    
    return collectEvents(spawn);
};

export const createInstance = () => {
    const proto = Object.getPrototypeOf(spawnify('true'));
    const instance = Object.create(proto);
    
    EventEmitter.call(instance);
    
    return instance;
};

export {collectEvents};
