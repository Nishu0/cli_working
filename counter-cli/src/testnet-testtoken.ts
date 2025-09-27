// This file is part of midnightntwrk/example-counter.
// Copyright (C) 2025 Midnight Foundation
// SPDX-License-Identifier: Apache-2.0

import pino from 'pino';
import { runTestToken } from './testtoken-cli';
import { TestnetRemoteConfig } from './config';
import { createLogger } from './logger-utils';
import { NetworkId, setNetworkId } from '@midnight-ntwrk/midnight-js-network-id';

// Explicitly set the network ID for testnet
setNetworkId(NetworkId.TestNet);

const config = new TestnetRemoteConfig();
const logger = await createLogger(config.logDir);

await runTestToken(config, logger).catch((error) => {
  logger.error('Fatal error:', error);
  process.exit(1);
});
