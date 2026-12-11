FROM nginx:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY public/ /usr/share/nginx/html/
ARG COMMIT=""
RUN sed -i -e "s/BUILT = \"\"/BUILT = \"$(date -u +%F)\"/" \
    -e "s/COMMIT = \"\"/COMMIT = \"$COMMIT\"/" /usr/share/nginx/html/js/version.js \
    && sed -i "s/BUILD = \"dev\"/BUILD = \"$COMMIT-$(date -u +%s)\"/" /usr/share/nginx/html/sw.js
