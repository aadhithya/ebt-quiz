FROM nginx:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY public/ /usr/share/nginx/html/
ARG COMMIT=""
RUN sed -i -e "s/BUILT = \"\"/BUILT = \"$(date -u +%F)\"/" \
    -e "s/COMMIT = \"\"/COMMIT = \"$COMMIT\"/" /usr/share/nginx/html/js/version.js
