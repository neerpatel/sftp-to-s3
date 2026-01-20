#!/bin/sh
set -e

echo "🚀 Starting SFTP-to-S3 Proxy Server..."

# Validate required environment variables
if [ -z "$AWS_ACCESS_KEY_ID" ] && [ -z "$AWS_REGION" ]; then
  echo "⚠️  Warning: AWS credentials not set via environment variables"
  echo "   Make sure IAM role or other AWS authentication is configured"
fi

# Check if user config exists
USER_CONFIG_PATH=${USER_CONFIG_PATH:-/app/config/users.json}
if [ ! -f "$USER_CONFIG_PATH" ]; then
  echo "❌ Error: User configuration file not found at $USER_CONFIG_PATH"
  echo "   Please mount your configuration file at this location"
  exit 1
fi

# Generate SSH host keys if they don't exist
SFTP_HOST_KEY_PATH=${SFTP_HOST_KEY_PATH:-/app/keys/ssh_host_rsa_key}
if [ ! -f "$SFTP_HOST_KEY_PATH" ]; then
  echo "🔑 Generating SSH host keys..."
  ssh-keygen -t rsa -b 4096 -f "$SFTP_HOST_KEY_PATH" -N "" -C "sftp-to-s3-host-key"
  ssh-keygen -t ed25519 -f "${SFTP_HOST_KEY_PATH}_ed25519" -N "" -C "sftp-to-s3-host-key-ed25519"
  echo "✅ SSH host keys generated"
else
  echo "✅ Using existing SSH host keys"
fi

# Print configuration summary
echo ""
echo "📊 Configuration Summary:"
echo "   Port: ${SFTP_PORT:-2222}"
echo "   User Config: $USER_CONFIG_PATH"
echo "   Host Key: $SFTP_HOST_KEY_PATH"
echo "   Log Level: ${LOG_LEVEL:-info}"
echo "   Log Format: ${LOG_FORMAT:-json}"
echo ""

# Execute the main command
exec "$@"
