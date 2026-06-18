const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const projectRoot = __dirname;
const config = getDefaultConfig(projectRoot);

const nestedReactNativePattern = new RegExp(
  `${projectRoot.replace(/\\/g, "/")}/node_modules/react-native/node_modules/react-native/.*`.replace(
    /\//g,
    "[/\\\\]",
  ),
);

config.resolver = {
  ...config.resolver,
  extraNodeModules: {
    ...config.resolver?.extraNodeModules,
    react: path.join(projectRoot, "node_modules/react"),
    "react-native": path.join(projectRoot, "node_modules/react-native"),
  },
  blockList: [...(config.resolver?.blockList ?? []), nestedReactNativePattern],
};

module.exports = config;
