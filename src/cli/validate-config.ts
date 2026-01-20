#!/usr/bin/env node

import * as path from 'path';
import { ConfigLoader } from '../config/ConfigLoader';

function printSuccess(config: any): void {
  console.log('\n✅ Configuration is valid!\n');

  const authMethodCount = {
    password: 0,
    publickey: 0,
    both: 0,
  };

  config.users.forEach((user: any) => {
    authMethodCount[user.authMethod as keyof typeof authMethodCount]++;
  });

  console.log(`  📊 Users configured: ${config.users.length}`);
  console.log(`  🔐 Authentication methods:`);
  if (authMethodCount.password > 0) {
    console.log(`     - Password only: ${authMethodCount.password}`);
  }
  if (authMethodCount.publickey > 0) {
    console.log(`     - SSH key only: ${authMethodCount.publickey}`);
  }
  if (authMethodCount.both > 0) {
    console.log(`     - Both (password + SSH key): ${authMethodCount.both}`);
  }

  console.log(`\n  👤 Configured users:`);
  config.users.forEach((user: any) => {
    const authBadge =
      user.authMethod === 'password'
        ? '🔑'
        : user.authMethod === 'publickey'
        ? '🔐'
        : '🔑+🔐';
    const permissions = [];
    if (user.permissions.allowRead) permissions.push('read');
    if (user.permissions.allowWrite) permissions.push('write');
    if (user.permissions.allowDelete) permissions.push('delete');

    console.log(
      `     ${authBadge} ${user.username} → s3://${user.s3.bucket}/${user.s3.prefix} (${permissions.join(', ')})`
    );
  });

  console.log('\n');
}

function printErrors(errors: string[]): void {
  console.log('\n❌ Configuration validation failed:\n');
  errors.forEach((error) => {
    console.log(`  - ${error}`);
  });
  console.log('\n');
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  let configPath: string | undefined;

  // Parse command line arguments
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--config=')) {
      configPath = args[i].split('=')[1];
    } else if (args[i] === '--config' && args[i + 1]) {
      configPath = args[i + 1];
      i++;
    }
  }

  // Default to ./config/users.json if not specified
  if (!configPath) {
    configPath = path.join(process.cwd(), 'config', 'users.json');
  }

  console.log(`\n🔍 Validating configuration: ${configPath}\n`);

  const loader = new ConfigLoader();
  const result = loader.validateUsersConfigFile(configPath);

  if (result.valid && result.config) {
    printSuccess(result.config);
    process.exit(0);
  } else {
    printErrors(result.errors || ['Unknown validation error']);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error('\n❌ Fatal error:', error.message);
  process.exit(1);
});
