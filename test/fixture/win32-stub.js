import {PassThrough} from 'node:stream';

const isVolume = (command) => /^[a-z]:$/i.test(command) ? [command] : null;

export {isVolume};
export const isChangeVolume = isVolume;
export const prepareCodePage = () => {};
export const unicodify = () => new PassThrough();
