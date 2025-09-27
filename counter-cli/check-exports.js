#!/usr/bin/env node

async function checkExports() {
  try {
    const walletSdk = await import('@midnight-ntwrk/wallet-sdk-address-format');
    console.log('Available exports:', Object.keys(walletSdk));
    console.log('Full module:', walletSdk);
  } catch (error) {
    console.error('Error importing wallet SDK:', error.message);
  }
}

checkExports();
