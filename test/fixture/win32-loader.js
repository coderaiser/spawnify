export const resolve = (specifier, context, next) => {
    if (specifier === 'win32')
        return {
            url: new URL('./win32-stub.js', import.meta.url).href,
            shortCircuit: true,
        };
    
    return next(specifier, context);
};
