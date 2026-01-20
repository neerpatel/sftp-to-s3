#!/usr/bin/env node

import * as bcrypt from 'bcrypt';
import * as readline from 'readline';

const BCRYPT_ROUNDS = 10;

async function hashPassword(): Promise<void> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question('Enter password to hash: ', async (password) => {
      rl.close();

      if (!password || password.length < 8) {
        console.error('\n❌ Error: Password must be at least 8 characters long');
        process.exit(1);
      }

      try {
        const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
        console.log('\n✅ Bcrypt hash generated successfully:');
        console.log(`\n${hash}\n`);
        console.log('Copy this hash into your config/users.json file.');
        resolve();
      } catch (error) {
        console.error('\n❌ Error generating hash:', (error as Error).message);
        process.exit(1);
      }
    });

    // Hide password input
    (rl as any).input.on('keypress', () => {
      const len = ((rl as any).line as string).length;
      readline.moveCursor(process.stdout, -len, 0);
      readline.clearLine(process.stdout, 1);
      process.stdout.write('*'.repeat(len));
    });
  });
}

hashPassword().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
