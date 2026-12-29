FROM python:3.12-slim
# On networks that inspect TLS, put the root certificate in dev/certs/*.crt.
COPY dev/certs/ /usr/local/share/ca-certificates/
RUN update-ca-certificates
WORKDIR /srv
COPY requirements.txt ./
COPY dev/requirements.txt dev/
RUN pip install --no-cache-dir -r dev/requirements.txt
COPY dev/fake_auth.py dev/
COPY backend/ backend/
WORKDIR /srv/backend
