#!/usr/bin/env bash
# Uploads the built site (the upload folder) to the web host with lftp. Run by GitHub
# Actions after every check has passed; see "Automatic upload" in the README.
#
# Settings come from the environment (repository variables and secrets):
#   UPLOAD_PROTOCOL   ftps (FTP over TLS, with a password) or sftp (with a key)
#   UPLOAD_HOST       e.g. xxxx.ftp.infomaniak.com
#   UPLOAD_USER       the FTP or SSH user
#   UPLOAD_DIR        the site's folder on the host, e.g. /sites/dialectic-of-definitions.com
#   UPLOAD_PASSWORD   secret, for ftps
#   UPLOAD_SSH_KEY    secret, for sftp: the private key
#   UPLOAD_KNOWN_HOSTS  for sftp: the host's line from known_hosts
#
# The folder on the host is made to match the upload folder exactly: files that are no
# longer in the site are deleted there. .well-known (certificates) and the
# host's own .user.ini are left alone.

set -euo pipefail

: "${UPLOAD_PROTOCOL:=ftps}"
: "${UPLOAD_HOST:?UPLOAD_HOST is not set}"
: "${UPLOAD_USER:?UPLOAD_USER is not set}"
: "${UPLOAD_DIR:?UPLOAD_DIR is not set}"

# A wrong folder plus --delete could empty something else: refuse the
# obvious mistakes.
case "$UPLOAD_DIR" in
  "" | "/" | "." | "~" | "/sites" | "/sites/") echo "UPLOAD_DIR “$UPLOAD_DIR” is too broad." >&2; exit 1 ;;
esac
[ -f upload/index.html ] && [ -f upload/.htaccess ] || { echo "The upload folder is incomplete; nothing uploaded." >&2; exit 1; }

common='set net:max-retries 3; set net:timeout 30; set cmd:fail-exit yes;'
mirror="mirror --reverse --delete --no-perms --parallel=4 --verbose=1 \
  --exclude-glob .well-known/ --exclude-glob .user.ini \
  upload/ \"$UPLOAD_DIR\"; bye"

case "$UPLOAD_PROTOCOL" in
  ftps)
    : "${UPLOAD_PASSWORD:?UPLOAD_PASSWORD is not set}"
    export LFTP_PASSWORD="$UPLOAD_PASSWORD"
    lftp --env-password -u "$UPLOAD_USER" "ftp://$UPLOAD_HOST" -e "$common
      set ftp:ssl-force true; set ftp:ssl-protect-data true; set ftp:ssl-protect-list true;
      set ssl:verify-certificate true; set ftp:passive-mode true;
      $mirror"
    ;;
  sftp)
    : "${UPLOAD_SSH_KEY:?UPLOAD_SSH_KEY is not set}"
    : "${UPLOAD_KNOWN_HOSTS:?UPLOAD_KNOWN_HOSTS is not set}"
    dir="$(mktemp -d)"
    trap 'rm -rf "$dir"' EXIT
    printf '%s\n' "$UPLOAD_SSH_KEY" > "$dir/key"
    printf '%s\n' "$UPLOAD_KNOWN_HOSTS" > "$dir/known_hosts"
    chmod 600 "$dir/key"
    lftp -u "$UPLOAD_USER," "sftp://$UPLOAD_HOST" -e "$common
      set sftp:auto-confirm no;
      set sftp:connect-program \"ssh -a -x -i $dir/key -o UserKnownHostsFile=$dir/known_hosts -o StrictHostKeyChecking=yes -o IdentitiesOnly=yes\";
      $mirror"
    ;;
  *)
    echo "UPLOAD_PROTOCOL must be ftps or sftp, not “$UPLOAD_PROTOCOL”." >&2
    exit 1
    ;;
esac

echo "Uploaded to $UPLOAD_HOST:$UPLOAD_DIR."
