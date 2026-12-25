const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const core = path.resolve(__dirname, '../core');

// The wallet core is shared with the contract tests. Its packages always come from this app,
// so there is only ever one copy of the cryptographic libraries in the bundle.
config.watchFolders = [core];
config.resolver.resolveRequest = (context, name, platform) => {
  if (name === '@vornex/core') return { type: 'sourceFile', filePath: path.join(core, 'src/index.ts') };
  const fromCore = context.originModulePath.startsWith(core) && !name.startsWith('.');
  const ctx = fromCore ? { ...context, originModulePath: path.join(__dirname, 'index.ts') } : context;
  return context.resolveRequest(ctx, name, platform);
};

module.exports = config;
