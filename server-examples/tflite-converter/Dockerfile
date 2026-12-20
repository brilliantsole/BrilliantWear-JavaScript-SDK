# The converter in a container, so TensorFlow's setup is the same on every computer:
#   docker build -t tflite-converter . && docker run --rm -p 5050:5050 tflite-converter
FROM python:3.12-slim
WORKDIR /converter
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY server.py .
COPY public public
EXPOSE 5050
# (0.0.0.0 inside the container: Docker's -p decides who can reach it)
CMD ["python", "server.py", "--host", "0.0.0.0"]
