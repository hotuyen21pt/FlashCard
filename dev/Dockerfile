FROM python:3.12-slim
# On networks that inspect TLS, put the root certificate in dev/certs/*.crt.
COPY dev/certs/ /usr/local/share/ca-certificates/
RUN update-ca-certificates
# requests has its own list of root certificates; use the one above.
ENV REQUESTS_CA_BUNDLE=/etc/ssl/certs/ca-certificates.crt
WORKDIR /srv
COPY requirements.txt ./
COPY dev/requirements.txt dev/
RUN pip install --no-cache-dir -r dev/requirements.txt
COPY backend/ backend/
COPY dev/fake_auth.py dev/
WORKDIR /srv/backend
