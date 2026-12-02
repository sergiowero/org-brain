// stdout is reserved for the MCP protocol: route any library logging to stderr.
console.log = console.error;
console.info = console.error;
console.warn = console.error;
console.debug = console.error;
