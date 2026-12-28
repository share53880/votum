#!/bin/zsh
# Starts a one-off local CloudBase verification server without saving the API key.
# The value is held only by this process and is never printed.
set -euo pipefail

read -rs "VOTUM_CLOUDBASE_KEY?CloudBase server API Key (input hidden): "
echo
if [[ -z "${VOTUM_CLOUDBASE_KEY}" ]]; then
  echo "No API Key entered; nothing was started."
  exit 1
fi

export CLOUDBASE_ENV_ID="votum-web1-d6ghris451f9faab6"
export CLOUDBASE_APIKEY="${VOTUM_CLOUDBASE_KEY}"
export PORT="5002"
unset VOTUM_CLOUDBASE_KEY

exec npm run dev
