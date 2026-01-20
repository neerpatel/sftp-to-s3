#!/usr/bin/env node

import inquirer from 'inquirer';
import * as bcrypt from 'bcrypt';
import * as fs from 'fs';
import * as path from 'path';
import { AWS_REGIONS } from '../config/defaults';
import { UserConfig, UsersConfig } from '../config/types';
import { validateUsersConfig } from '../config/ConfigValidator';

const BCRYPT_ROUNDS = 10;

async function promptUser(): Promise<UserConfig> {
  console.log('\n📝 Configure a new user:\n');

  const answers = await inquirer.prompt([
    {
      type: 'input',
      name: 'username',
      message: 'Username (alphanumeric, 3-32 chars):',
      validate: (input: string) => {
        if (!/^[a-zA-Z0-9]{3,32}$/.test(input)) {
          return 'Username must be alphanumeric and between 3-32 characters';
        }
        return true;
      },
    },
    {
      type: 'list',
      name: 'authMethod',
      message: 'Authentication method:',
      choices: [
        { name: 'Password only', value: 'password' },
        { name: 'SSH public key only', value: 'publickey' },
        { name: 'Both password and SSH key', value: 'both' },
      ],
    },
  ]);

  let password: string | undefined;
  let publicKeys: string[] | undefined;

  // Handle password
  if (answers.authMethod === 'password' || answers.authMethod === 'both') {
    const passwordAnswer = await inquirer.prompt([
      {
        type: 'password',
        name: 'password',
        message: 'Password (min 8 characters):',
        mask: '*',
        validate: (input: string) => {
          if (input.length < 8) {
            return 'Password must be at least 8 characters';
          }
          return true;
        },
      },
    ]);

    password = await bcrypt.hash(passwordAnswer.password, BCRYPT_ROUNDS);
    console.log('  ✅ Password hashed');
  }

  // Handle SSH keys
  if (answers.authMethod === 'publickey' || answers.authMethod === 'both') {
    publicKeys = [];
    let addMore = true;

    while (addMore) {
      const keyAnswer = await inquirer.prompt([
        {
          type: 'list',
          name: 'keySource',
          message: 'How would you like to add the SSH public key?',
          choices: [
            { name: 'Paste key directly', value: 'paste' },
            { name: 'Load from file', value: 'file' },
          ],
        },
      ]);

      if (keyAnswer.keySource === 'paste') {
        const keyInput = await inquirer.prompt([
          {
            type: 'input',
            name: 'key',
            message: 'Paste SSH public key:',
            validate: (input: string) => {
              if (!input.trim().startsWith('ssh-')) {
                return 'Invalid SSH public key format (should start with ssh-rsa, ssh-ed25519, etc.)';
              }
              return true;
            },
          },
        ]);
        publicKeys.push(keyInput.key.trim());
      } else {
        const fileInput = await inquirer.prompt([
          {
            type: 'input',
            name: 'filePath',
            message: 'Path to public key file:',
            default: '~/.ssh/id_rsa.pub',
            validate: (input: string) => {
              const resolvedPath = input.replace('~', process.env.HOME || '');
              if (!fs.existsSync(resolvedPath)) {
                return `File not found: ${resolvedPath}`;
              }
              return true;
            },
          },
        ]);

        const resolvedPath = fileInput.filePath.replace('~', process.env.HOME || '');
        const keyContent = fs.readFileSync(resolvedPath, 'utf-8').trim();
        publicKeys.push(keyContent);
      }

      console.log(`  ✅ SSH key added (${publicKeys.length} total)`);

      const continueAnswer = await inquirer.prompt([
        {
          type: 'confirm',
          name: 'addAnother',
          message: 'Add another SSH key?',
          default: false,
        },
      ]);

      addMore = continueAnswer.addAnother;
    }
  }

  // S3 configuration
  const s3Config = await inquirer.prompt([
    {
      type: 'input',
      name: 'bucket',
      message: 'S3 bucket name:',
      validate: (input: string) => {
        if (!/^[a-z0-9][a-z0-9.-]*[a-z0-9]$/.test(input)) {
          return 'Invalid S3 bucket name';
        }
        return true;
      },
    },
    {
      type: 'input',
      name: 'prefix',
      message: 'S3 prefix (folder path, optional):',
      default: '',
      filter: (input: string) => {
        // Remove leading/trailing slashes
        return input.replace(/^\/+|\/+$/g, '');
      },
    },
    {
      type: 'list',
      name: 'region',
      message: 'AWS region:',
      choices: AWS_REGIONS,
      default: 'us-east-1',
    },
  ]);

  // Permissions
  const permissions = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'allowRead',
      message: 'Allow read access?',
      default: true,
    },
    {
      type: 'confirm',
      name: 'allowWrite',
      message: 'Allow write access?',
      default: true,
    },
    {
      type: 'confirm',
      name: 'allowDelete',
      message: 'Allow delete access?',
      default: false,
    },
  ]);

  return {
    username: answers.username,
    authMethod: answers.authMethod,
    password,
    publicKeys,
    s3: {
      bucket: s3Config.bucket,
      prefix: s3Config.prefix,
      region: s3Config.region,
    },
    permissions: {
      allowRead: permissions.allowRead,
      allowWrite: permissions.allowWrite,
      allowDelete: permissions.allowDelete,
    },
  };
}

async function generateConfig(): Promise<void> {
  console.log('\n🚀 SFTP-to-S3 Configuration Generator\n');

  const args = process.argv.slice(2);

  // Check for --template flag
  if (args.includes('--template')) {
    await generateTemplate();
    return;
  }

  const users: UserConfig[] = [];
  let addMore = true;

  while (addMore) {
    const user = await promptUser();
    users.push(user);

    console.log(`\n✅ User "${user.username}" configured\n`);

    const continueAnswer = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'addAnother',
        message: 'Add another user?',
        default: false,
      },
    ]);

    addMore = continueAnswer.addAnother;
  }

  const config: UsersConfig = { users };

  // Validate the configuration
  const validation = validateUsersConfig(config);
  if (!validation.valid) {
    console.error('\n❌ Configuration validation failed:');
    validation.errors?.forEach((error) => console.error(`  - ${error}`));
    process.exit(1);
  }

  // Ask where to save
  const saveAnswer = await inquirer.prompt([
    {
      type: 'input',
      name: 'outputPath',
      message: 'Save configuration to:',
      default: './config/users.json',
    },
  ]);

  const outputPath = path.resolve(saveAnswer.outputPath);
  const outputDir = path.dirname(outputPath);

  // Create directory if it doesn't exist
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // Write configuration
  fs.writeFileSync(outputPath, JSON.stringify(config, null, 2), 'utf-8');

  console.log(`\n✅ Configuration saved to: ${outputPath}\n`);
  console.log('Next steps:');
  console.log(`  1. Validate: npm run validate-config -- --config=${outputPath}`);
  console.log('  2. Start server: npm run dev\n');
}

async function generateTemplate(): Promise<void> {
  const templatePath = path.join(process.cwd(), 'config', 'users.json.example');
  const templateDir = path.dirname(templatePath);

  if (!fs.existsSync(templateDir)) {
    fs.mkdirSync(templateDir, { recursive: true });
  }

  const template = {
    users: [
      {
        username: 'user1',
        authMethod: 'password',
        password: '$2b$10$EXAMPLE_HASH_USE_npm_run_hash-password',
        s3: {
          bucket: 'my-bucket',
          prefix: 'user1',
          region: 'us-east-1',
        },
        permissions: {
          allowRead: true,
          allowWrite: true,
          allowDelete: false,
        },
      },
      {
        username: 'user2',
        authMethod: 'publickey',
        publicKeys: ['ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABAQC... user@host'],
        s3: {
          bucket: 'my-bucket',
          prefix: 'user2',
          region: 'us-east-1',
        },
        permissions: {
          allowRead: true,
          allowWrite: true,
          allowDelete: true,
        },
      },
      {
        username: 'user3',
        authMethod: 'both',
        password: '$2b$10$EXAMPLE_HASH_USE_npm_run_hash-password',
        publicKeys: ['ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI... user@host'],
        s3: {
          bucket: 'another-bucket',
          prefix: 'user3',
          region: 'us-west-2',
        },
        permissions: {
          allowRead: true,
          allowWrite: false,
          allowDelete: false,
        },
      },
    ],
  };

  fs.writeFileSync(templatePath, JSON.stringify(template, null, 2), 'utf-8');
  console.log(`\n✅ Template configuration created: ${templatePath}\n`);
}

generateConfig().catch((error) => {
  console.error('\n❌ Fatal error:', error.message);
  process.exit(1);
});
