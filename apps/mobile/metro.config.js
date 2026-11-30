// Learn more: https://docs.expo.dev/guides/monorepos/
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const config = getDefaultConfig(projectRoot);

/**
 * The shared libs (@seerial/api, @seerial/domain...) declare their own React dependencies, and
 * pnpm can resolve them to other copies. Two copies of React (or of TanStack Query, which keeps
 * a React context) break hooks at runtime, so these always come from this app.
 */
const SINGLETONS = ['react', 'react-native', '@tanstack/react-query', 'zustand', 'axios'];

const defaultResolveRequest = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const singleton = SINGLETONS.find(
    (name) => moduleName === name || moduleName.startsWith(`${name}/`),
  );

  if (singleton) {
    return context.resolveRequest(
      { ...context, originModulePath: path.join(projectRoot, 'package.json') },
      moduleName,
      platform,
    );
  }

  return defaultResolveRequest
    ? defaultResolveRequest(context, moduleName, platform)
    : context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
