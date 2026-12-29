ARG CLI_IMAGE
FROM ${CLI_IMAGE} AS cli

FROM uselagoon/php-8.4-fpm:26.12.3
COPY --from=cli /app /app
