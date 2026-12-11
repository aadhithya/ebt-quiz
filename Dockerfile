FROM nginx:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY public/ /usr/share/nginx/html/
RUN sed -i "s/BUILT = \"\"/BUILT = \"$(date -u +%F)\"/" /usr/share/nginx/html/js/version.js
