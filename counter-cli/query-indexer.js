#!/usr/bin/env node

import http from 'http';

const INDEXER_URL = 'http://127.0.0.1:55006/api/v1/graphql';

// Transaction hashes we want to verify
const TRANSACTION_HASHES = [
  '00000000b26d1a263812b718a33bbd3824d48b1d235d2be20d0b9632ee0542d491a31e32', // Deploy
  '0000000057d06f6ee59cce070911b0b47a807657309153e4480435dd4e40d5d2d9cf8c2d', // Initialize
  '000000002198affe0f955a7e8fe2a7b55bf6b71531e71d7028cb3f6c06dd104c34eb636a'  // Mint
];

const CONTRACT_ADDRESS = '0200214bd4e720f25a19354453470d6c31f323f2b47fc5b5e1997cf78fdaf9d72410';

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

async function main() {
  console.log('🔍 Querying Midnight Indexer for TestToken transactions...\n');
  
  // Try to get recent blocks
  console.log('📦 Querying recent blocks...');
  try {
    for (let height = 30; height <= 70; height += 5) {
      const blockQuery = `{ 
        block(offset: { height: ${height} }) { 
          height 
          transactions { 
            hash 
            contractActions { 
              address 
            } 
          } 
        } 
      }`;
      
      const result = await queryGraphQL(blockQuery);
      if (result.data?.block) {
        console.log(`Block ${result.data.block.height}:`);
        result.data.block.transactions.forEach(tx => {
          console.log(`  📄 Transaction: ${tx.hash}`);
          if (TRANSACTION_HASHES.includes(tx.hash)) {
            console.log(`    ✅ FOUND OUR TRANSACTION!`);
          }
          if (tx.contractActions?.length > 0) {
            tx.contractActions.forEach(action => {
              console.log(`    🏗️  Contract: ${action.address}`);
              if (action.address === CONTRACT_ADDRESS) {
                console.log(`      ✅ FOUND OUR TESTTOKEN CONTRACT!`);
              }
            });
          }
        });
      } else if (result.errors) {
        console.log(`❌ Error querying block ${height}:`, result.errors[0]?.message);
        break;
      }
    }
  } catch (error) {
    console.error('❌ Error querying blocks:', error.message);
  }

  console.log('\n🎯 Summary:');
  console.log('Transaction Hashes to verify:');
  TRANSACTION_HASHES.forEach((hash, i) => {
    const names = ['Deploy', 'Initialize', 'Mint'];
    console.log(`  ${names[i]}: ${hash}`);
  });
  console.log(`Contract Address: ${CONTRACT_ADDRESS}`);
}

main().catch(console.error);
