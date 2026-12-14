#!/usr/bin/env bash
set -euo pipefail

# Upstream v1.39.0 pkg/drivers/kic/types.go publishes the same digest in both registries.
expected_version=v1.39.0
version=$(minikube version --short)
if [[ "$version" != "$expected_version" ]]; then
  echo "Minikube version changed to $version; review the upstream KIC image pin." >&2
  exit 1
fi

digest=sha256:4a1c825b61479e6c898851ea66f13c620aaeab6002746e95067fc2c4b38a0b24
images=(
  "docker.io/kicbase/stable:v0.0.51@$digest"
  "gcr.io/k8s-minikube/kicbase:v0.0.51@$digest"
)

prepare_image() {
  local image=$1
  if ! docker image inspect "$image" >/dev/null 2>&1; then
    echo "Pulling pinned KIC image: $image"
    timeout --foreground --kill-after=5s 90s docker pull "$image" || return 1
  fi
  # Minikube checks repository:tag@digest, not merely the image ID.
  docker image tag "$image" "${image%@*}" || return 1
  docker images --format '{{.Repository}}:{{.Tag}}@{{.Digest}}' | grep -Fx -- "${image#docker.io/}"
}

for image in "${images[@]}"; do
  if prepare_image "$image"; then
    echo "Starting Minikube with local pinned image: $image"
    exec minikube "$@" "--base-image=$image" --interactive=false --alsologtostderr -v=1
  fi
  echo "KIC image preparation failed: $image" >&2
done

echo 'Neither official registry supplied the pinned Minikube base image.' >&2
exit 1
