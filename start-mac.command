#!/bin/sh
cd "$(dirname "$0")" || exit 1
npm install || exit 1
(sleep 2; open http://localhost:8080) &
node server.js
