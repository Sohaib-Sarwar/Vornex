import hardhatToolboxViem from "@nomicfoundation/hardhat-toolbox-viem";
import { defineConfig } from "hardhat/config";

export default defineConfig({
  plugins: [hardhatToolboxViem],
  solidity: {
    version: "0.8.30",
    settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: "cancun" },
  },
  // Hardhat does not ship Base Sepolia's upgrade history, so name the rules to run the fork with.
  chainDescriptors: {
    84532: {
      name: "Base Sepolia",
      chainType: "op",
      hardforkHistory: { isthmus: { blockNumber: 0 } },
    },
  },
  networks: {
    // Local copy of Base Sepolia, used to test against the real USDC contract. No key needed.
    baseSepoliaFork: {
      type: "edr-simulated",
      chainType: "op",
      chainId: 84532,
      forking: { url: "https://sepolia.base.org" },
    },
  },
});
