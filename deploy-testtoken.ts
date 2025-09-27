#!/usr/bin/env npx tsx

import { stdin as input, stdout as output } from 'node:process';
import { createInterface } from 'node:readline/promises';
import pino from 'pino';
import { buildFreshWallet, buildWalletAndWaitForFunds } from './counter-cli/src/api';
import { deployTestToken, setLogger } from './counter-cli/src/testtoken-deploy';

const logger = pino({
  level: 'info',
  transport: {
    target: 'pino-pretty',
    options: {
      colorize: true,
      translateTime: 'SYS:standard'
    }
  }
});

const config = {
  indexer: 'https://indexer.testnet.midnight.network',
  indexerWS: 'wss://indexer.testnet.midnight.network',
  node: 'https://rpc.testnet.midnight.network',
  proofServer: 'http://localhost:6300'
};

async function main() {
  setLogger(logger);
  
  const rli = createInterface({ input, output, terminal: true });
  
  try {
    logger.info('🚀 TestToken Deployment Tool');
    logger.info('=============================');
    
    // Wallet setup
    const walletChoice = await rli.question(`
Choose wallet option:
  1. Build a fresh wallet (generates new seed)
  2. Use existing seed
Enter choice (1 or 2): `);
    
    let wallet;
    if (walletChoice === '1') {
      logger.info('Building fresh wallet...');
      wallet = await buildFreshWallet(config);
    } else if (walletChoice === '2') {
      const seed = await rli.question('Enter your wallet seed (64-character hex string): ');
      wallet = await buildWalletAndWaitForFunds(config, seed, '');
    } else {
      logger.error('Invalid choice. Exiting...');
      return;
    }
    
    // Token parameters
    const tokenName = await rli.question('Enter token name (e.g., "Test Token"): ');
    const tokenSymbol = await rli.question('Enter token symbol (e.g., "TEST"): ');
    const decimalsInput = await rli.question('Enter decimals (default: 18): ');
    const decimals = decimalsInput ? parseInt(decimalsInput, 10) : 18;
    
    // Deploy the contract
    logger.info(`Deploying TestToken with name: "${tokenName}", symbol: "${tokenSymbol}", decimals: ${decimals}`);
    
    const deployedContract = await deployTestToken(wallet, config, tokenName, tokenSymbol, decimals);
    
    logger.info('✅ TestToken deployment completed successfully!');
    logger.info(`📄 Contract Address: ${deployedContract.deployTxData.public.contractAddress}`);
    logger.info(`🔗 Transaction ID: ${deployedContract.deployTxData.public.txId}`);
    logger.info(`📦 Block Height: ${deployedContract.deployTxData.public.blockHeight}`);
    
    // Save important information
    logger.info('\n📋 IMPORTANT: Save this information!');
    logger.info('=====================================');
    logger.info(`Contract Address: ${deployedContract.deployTxData.public.contractAddress}`);
    logger.info(`Token Name: ${tokenName}`);
    logger.info(`Token Symbol: ${tokenSymbol}`);
    logger.info(`Decimals: ${decimals}`);
    
  } catch (error) {
    logger.error('❌ Deployment failed:', error);
  } finally {
    rli.close();
    process.exit(0);
  }
}

main().catch((error) => {
  logger.error('Fatal error:', error);
  process.exit(1);
});
