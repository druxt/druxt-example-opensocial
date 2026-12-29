# The site. It is built against the recorded Drupal, which is one of its
# packages, as there is no Drupal while an image is built. The recording is of
# the same Open Social that drupal/ installs, so both have the same fields and
# displays. The site reads the real one when it starts.
FROM uselagoon/node-22-builder:26.12.3 AS build
WORKDIR /app
# Only what the install reads, so a change to the site reuses its packages.
COPY package.json package-lock.json /app/
RUN npm ci --no-audit --no-fund
COPY . /app/
RUN rm -rf drupal && npm run build

FROM uselagoon/node-22:26.12.3
WORKDIR /app
COPY --from=build --chown=10000:0 /app /app
ENV HOST=0.0.0.0 PORT=3000 NODE_ENV=production DRUXT_BASE_URL=http://nginx:8080
EXPOSE 3000
# Lagoon has one proxy in front of the site: server/address.js.
ENV PROXIES=1
CMD ["node", "scripts/dev.mjs", "start"]
