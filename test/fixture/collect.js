export const collectEvents = (spawn) => new Promise((resolve) => {
    const result = {
        data: [],
        errors: [],
        paths: [],
        started: false,
    };
    
    spawn.on('start', () => {
        result.started = true;
    });
    
    spawn.on('data', (data) => {
        result.data.push(data);
    });
    
    spawn.on('error', (error) => {
        result.errors.push(error.message);
    });
    
    spawn.on('path', (path) => {
        result.paths.push(path);
    });
    
    spawn.on('close', () => {
        resolve(result);
    });
});
