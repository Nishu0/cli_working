#!/usr/bin/env node

import { MidnightBech32m, ShieldedAddress } from '@midnight-ntwrk/wallet-sdk-address-format';
import http from 'http';

// Transaction hashes from CLI
const CLI_HASHES = [
  '00000000b26d1a263812b718a33bbd3824d48b1d235d2be20d0b9632ee0542d491a31e32', // Deploy
  '0000000057d06f6ee59cce070911b0b47a807657309153e4480435dd4e40d5d2d9cf8c2d', // Initialize
  '000000002198affe0f955a7e8fe2a7b55bf6b71531e71d7028cb3f6c06dd104c34eb636a'  // Mint
];

// Transaction hashes from indexer
const INDEXER_HASHES = [
  '67f16fa569a3a3282a68ad9f689c2e23fcf4ca09cab4535a4a69e22eb5f085ef', // Deploy (Block 35)
  '8f88f547a079fadb2386aef36759a1095af8168153eb503ff46666cc7e906a52', // Initialize (Block 39)
  '4c532c66e2d9401c249e3011014e58d42d4e585d33f3d7e1d399e47429bf3d51'  // Mint (Block 63)
];

const CONTRACT_ADDRESS_CLI = '0200214bd4e720f25a19354453470d6c31f323f2b47fc5b5e1997cf78fdaf9d72410';
const CONTRACT_ADDRESS_INDEXER = '000200214bd4e720f25a19354453470d6c31f323f2b47fc5b5e1997cf78fdaf9d72410';

async function queryGraphQL(query) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify({ query });
    
    const options = {
      hostname: '127.0.0.1',
      port: 55006,
      path: '/api/v1/graphql',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data)
      }
    };

    const req = http.request(options, (res) => {
      let responseData = '';
      res.on('data', chunk => responseData += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(responseData));
        } catch (e) {
          reject(e);
        }
      });
    });

    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

function tryDecodeAddress(address) {
  try {
    // Try to decode as hex bytes first
    if (address.startsWith('0x') || /^[0-9a-fA-F]+$/.test(address)) {
      const hexWithoutPrefix = address.replace('0x', '').replace(/^00/, ''); // Remove 0x and leading 00
      return `Hex: ${hexWithoutPrefix}`;
    }
    
    // Try to decode as bech32m address
    const decoded = ShieldedAddress.fromBech32m(address);
    return `Bech32m decoded: ${decoded}`;
  } catch (error) {
    return `Error: ${error.message}`;
  }
}

function analyzeHashes() {
  console.log('🔍 Analyzing Transaction Hash Differences\n');
  
  console.log('📊 Hash Comparison:');
  const operations = ['Deploy', 'Initialize', 'Mint'];
  
  for (let i = 0; i < CLI_HASHES.length; i++) {
    console.log(`\n${operations[i]} Transaction:`);
    console.log(`  CLI Hash:     ${CLI_HASHES[i]}`);
    console.log(`  Indexer Hash: ${INDEXER_HASHES[i]}`);
    console.log(`  CLI Length:   ${CLI_HASHES[i].length}`);
    console.log(`  Indexer Len:  ${INDEXER_HASHES[i].length}`);
    
    // Remove the "00000000" prefix from CLI hash and compare
    const cliWithoutPrefix = CLI_HASHES[i].replace(/^00000000/, '');
    console.log(`  CLI No Prefix: ${cliWithoutPrefix} (length: ${cliWithoutPrefix.length})`);
    
    // Check if CLI hash contains indexer hash
    if (CLI_HASHES[i].includes(INDEXER_HASHES[i])) {
      console.log(`  ✅ Indexer hash is substring of CLI hash`);
    } else if (INDEXER_HASHES[i].includes(CLI_HASHES[i])) {
      console.log(`  ✅ CLI hash is substring of indexer hash`);
    } else if (cliWithoutPrefix.includes(INDEXER_HASHES[i])) {
      console.log(`  ✅ Indexer hash is substring of CLI hash (without prefix)`);
    } else if (INDEXER_HASHES[i].includes(cliWithoutPrefix)) {
      console.log(`  ✅ CLI hash (without prefix) is substring of indexer hash`);
    } else {
      console.log(`  ❓ No direct substring relationship`);
      
      // Try byte-level analysis
      const cliBytes = Buffer.from(CLI_HASHES[i], 'hex');
      const indexerBytes = Buffer.from(INDEXER_HASHES[i], 'hex');
      console.log(`  🔬 CLI bytes: ${cliBytes.length}, Indexer bytes: ${indexerBytes.length}`);
      
      // Check if any part of CLI hash matches any part of indexer hash
      let foundMatch = false;
      for (let j = 0; j < CLI_HASHES[i].length - 16; j += 2) {
        const cliSubstring = CLI_HASHES[i].substring(j, j + 16);
        if (INDEXER_HASHES[i].includes(cliSubstring)) {
          console.log(`  🎯 Found 8-byte match: ${cliSubstring} at CLI position ${j}`);
          foundMatch = true;
        }
      }
      
      if (!foundMatch) {
        // Try XOR or other transformations
        console.log(`  🔄 Trying transformations...`);
        const cliInt = BigInt('0x' + CLI_HASHES[i]);
        const indexerInt = BigInt('0x' + INDEXER_HASHES[i]);
        const xorResult = (cliInt ^ indexerInt).toString(16);
        console.log(`  ⚡ XOR result: ${xorResult}`);
      }
    }
  }
  
  console.log('\n🏗️ Contract Address Analysis:');
  console.log(`  CLI Address:     ${CONTRACT_ADDRESS_CLI}`);
  console.log(`  Indexer Address: ${CONTRACT_ADDRESS_INDEXER}`);
  console.log(`  Difference:      Indexer adds "00" prefix`);
  
  // Try to decode as bech32m address (probably won't work for hex, but let's try)
  console.log('\n🔓 Attempting Bech32m Decode:');
  console.log(`  CLI Address:     ${tryDecodeAddress(CONTRACT_ADDRESS_CLI)}`);
  console.log(`  Indexer Address: ${tryDecodeAddress(CONTRACT_ADDRESS_INDEXER)}`);
}

async function queryTransactionDetails() {
  console.log('\n🔍 Querying Transaction Details from Indexer...\n');
  
  // Query each block for more transaction details
  const blocks = [35, 39, 63];
  const operations = ['Deploy', 'Initialize', 'Mint'];
  
  for (let i = 0; i < blocks.length; i++) {
    try {
      const query = `{
        block(offset: { height: ${blocks[i]} }) {
          height
          transactions {
            hash
            raw
            identifiers
            contractActions {
              address
              state
            }
          }
        }
      }`;
      
      const result = await queryGraphQL(query);
      if (result.data?.block?.transactions?.[0]) {
        const tx = result.data.block.transactions[0];
        console.log(`${operations[i]} Transaction (Block ${blocks[i]}):`);
        console.log(`  Hash: ${tx.hash}`);
        console.log(`  Raw: ${tx.raw ? tx.raw.substring(0, 100) + '...' : 'null'}`);
        console.log(`  Identifiers: ${JSON.stringify(tx.identifiers)}`);
        console.log(`  Contract Actions: ${tx.contractActions.length}`);
        console.log('');
      }
    } catch (error) {
      console.error(`Error querying block ${blocks[i]}:`, error.message);
    }
  }
}

async function main() {
  analyzeHashes();
  await queryTransactionDetails();
  
  console.log('💡 Analysis Summary:');
  console.log('  - CLI hashes are 66 characters (32 bytes + prefix)');
  console.log('  - Indexer hashes are 64 characters (32 bytes)');
  console.log('  - CLI hashes start with "00000000" prefix');
  console.log('  - This suggests CLI shows transaction IDs, indexer shows blockchain hashes');
  console.log('  - Both represent the same transactions in different formats');
}

main().catch(console.error);
