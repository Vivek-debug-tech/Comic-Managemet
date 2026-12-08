const { createServer } = require('vite');

(async () => {
  try {
    const server = await createServer({
      configFile: './vite.config.js',
      server: {
        host: '0.0.0.0',
        port: 5175
      }
    });
    
    await server.listen();
    server.printUrls();
    console.log('\n✓ Server is running and listening');
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
})();
