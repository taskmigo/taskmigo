#!/bin/sh
# Writes a certificate authority and a server certificate for a test mail server. Development and testing only.
#
# Usage: certificates.sh <directory> [<host name>...]
set -eu

directory=$1
shift
names="DNS:localhost,DNS:mailpit,IP:127.0.0.1"
for name in "$@"; do
  names="$names,DNS:$name"
done

mkdir -p "$directory"
cd "$directory"
# Kept while they stay valid for another day.
[ -s ca.crt ] && [ -s server.crt ] && [ -s server.key ] &&
  openssl x509 -checkend 86400 -noout -in server.crt >/dev/null && exit 0

openssl req -x509 -newkey rsa:2048 -nodes -days 30 -subj "/CN=Taskmigo test mail CA" \
  -addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,keyCertSign,cRLSign" \
  -keyout ca.key -out ca.crt
openssl req -newkey rsa:2048 -nodes -subj "/CN=localhost" -keyout server.key -out server.csr
printf 'subjectAltName=%s\nextendedKeyUsage=serverAuth\nbasicConstraints=CA:FALSE\n' "$names" >server.ext
openssl x509 -req -days 30 -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial -extfile server.ext -out server.crt
rm -f ca.key ca.srl server.csr server.ext
# The mail server runs as another user. These files protect nothing outside a developer's machine.
chmod 644 ca.crt server.crt server.key
