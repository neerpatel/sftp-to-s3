import Joi from 'joi';
import { AWS_REGIONS } from './defaults';

// Bcrypt hash pattern: $2b$10$...
const BCRYPT_HASH_PATTERN = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;

// SSH public key patterns
const SSH_KEY_PATTERNS = [
  /^ssh-rsa AAAA[0-9A-Za-z+/]+[=]{0,3}(\s+.*)?$/,
  /^ssh-ed25519 AAAA[0-9A-Za-z+/]+[=]{0,3}(\s+.*)?$/,
  /^ecdsa-sha2-nistp256 AAAA[0-9A-Za-z+/]+[=]{0,3}(\s+.*)?$/,
  /^ecdsa-sha2-nistp384 AAAA[0-9A-Za-z+/]+[=]{0,3}(\s+.*)?$/,
  /^ecdsa-sha2-nistp521 AAAA[0-9A-Za-z+/]+[=]{0,3}(\s+.*)?$/,
];

const sshPublicKeyValidator = (value: string, helpers: Joi.CustomHelpers) => {
  const isValid = SSH_KEY_PATTERNS.some((pattern) => pattern.test(value));
  if (!isValid) {
    return helpers.error('any.invalid');
  }
  return value;
};

const userSchema = Joi.object({
  username: Joi.string()
    .alphanum()
    .min(3)
    .max(32)
    .required()
    .messages({
      'string.alphanum': 'Username must contain only alphanumeric characters',
      'string.min': 'Username must be at least 3 characters long',
      'string.max': 'Username must not exceed 32 characters',
    }),

  authMethod: Joi.string()
    .valid('password', 'publickey', 'both')
    .required()
    .messages({
      'any.only': 'authMethod must be one of: password, publickey, both',
    }),

  password: Joi.when('authMethod', {
    is: 'password',
    then: Joi.string()
      .pattern(BCRYPT_HASH_PATTERN)
      .required()
      .messages({
        'string.pattern.base': 'Password must be a valid bcrypt hash (use npm run hash-password)',
      }),
    otherwise: Joi.when('authMethod', {
      is: 'both',
      then: Joi.string()
        .pattern(BCRYPT_HASH_PATTERN)
        .required()
        .messages({
          'string.pattern.base': 'Password must be a valid bcrypt hash (use npm run hash-password)',
        }),
      otherwise: Joi.forbidden().messages({
        'any.unknown': 'password field should not be present when authMethod is "publickey"',
      }),
    }),
  }),

  publicKeys: Joi.when('authMethod', {
    is: 'publickey',
    then: Joi.array()
      .items(
        Joi.string().custom(sshPublicKeyValidator).messages({
          'any.invalid': 'Invalid SSH public key format',
        })
      )
      .min(1)
      .required()
      .messages({
        'array.min': 'At least one public key is required',
      }),
    otherwise: Joi.when('authMethod', {
      is: 'both',
      then: Joi.array()
        .items(
          Joi.string().custom(sshPublicKeyValidator).messages({
            'any.invalid': 'Invalid SSH public key format',
          })
        )
        .min(1)
        .required()
        .messages({
          'array.min': 'At least one public key is required',
        }),
      otherwise: Joi.forbidden().messages({
        'any.unknown': 'publicKeys field should not be present when authMethod is "password"',
      }),
    }),
  }),

  s3: Joi.object({
    bucket: Joi.string()
      .pattern(/^[a-z0-9][a-z0-9.-]*[a-z0-9]$/)
      .min(3)
      .max(63)
      .required()
      .messages({
        'string.pattern.base': 'Invalid S3 bucket name format',
        'string.min': 'Bucket name must be at least 3 characters',
        'string.max': 'Bucket name must not exceed 63 characters',
      }),

    prefix: Joi.string()
      .allow('')
      .default('')
      .pattern(/^[^/].*[^/]$|^$/)
      .messages({
        'string.pattern.base': 'Prefix should not start or end with /',
      }),

    region: Joi.string()
      .valid(...AWS_REGIONS)
      .required()
      .messages({
        'any.only': `Region must be a valid AWS region (e.g., us-east-1, eu-west-1)`,
      }),
  }).required(),

  permissions: Joi.object({
    allowRead: Joi.boolean().default(true),
    allowWrite: Joi.boolean().default(true),
    allowDelete: Joi.boolean().default(false),
  }).default({
    allowRead: true,
    allowWrite: true,
    allowDelete: false,
  }),
});

export const usersConfigSchema = Joi.object({
  users: Joi.array()
    .items(userSchema)
    .min(1)
    .required()
    .custom((users) => {
      // Check for duplicate usernames
      const usernames = users.map((u: { username: string }) => u.username);
      const duplicates = usernames.filter(
        (name: string, index: number) => usernames.indexOf(name) !== index
      );
      if (duplicates.length > 0) {
        const uniqueDuplicates = [...new Set(duplicates)];
        throw new Error(`Duplicate usernames found: ${uniqueDuplicates.join(', ')}`);
      }
      return users;
    })
    .messages({
      'array.min': 'At least one user must be configured',
    }),
});

export interface ValidationResult {
  valid: boolean;
  errors?: string[];
  value?: any;
}

export function validateUsersConfig(config: unknown): ValidationResult {
  const result = usersConfigSchema.validate(config, {
    abortEarly: false,
    stripUnknown: true,
  });

  if (result.error) {
    return {
      valid: false,
      errors: result.error.details.map((detail) => detail.message),
    };
  }

  return {
    valid: true,
    value: result.value,
  };
}
