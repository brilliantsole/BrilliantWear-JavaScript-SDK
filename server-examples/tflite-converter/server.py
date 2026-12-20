"""
Converts TensorFlow.js models to TensorFlow Lite, for pages that train models in the browser (with TensorFlow.js or
ml5.js) and upload them to devices - without Edge Impulse or another service.

    python3 -m venv .venv && .venv/bin/pip install -r requirements.txt    (once)
    .venv/bin/python server.py [--port 5050] [--host 127.0.0.1]

POST /convert          a TensorFlow.js layers model, as model.save() sends it: model.json and its weights (multipart)
    ?quantize=int8     integer model (smaller and faster on devices). Needs "representativeData": a JSON array of
                       sample inputs (a few dozen from the training data), sent with the model
    returns            the .tflite model (or a JSON { error } with status 400)
GET /                  a page to convert model files by hand

From a page (TensorFlow.js, or ml5's neuralNetwork.model):

    const result = await model.save(tf.io.http("http://localhost:5050/convert"));
    const tflite = await result.responses[0].arrayBuffer();
"""

import sys

# (TensorFlow 2.22 runs on Python 3.10 to 3.13: say so plainly instead of failing on an import)
if sys.version_info < (3, 10):
    sys.exit(
        f"This is Python {sys.version.split()[0]}: the converter needs Python 3.10 to 3.13. "
        "Make its .venv with a newer one (eg python3.12 -m venv .venv), then run .venv/bin/python server.py"
    )

import argparse
import email.parser
import email.policy
import json
import mimetypes
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import numpy as np
import tensorflow as tf
import tf_keras  # Keras 2: it reads TensorFlow.js' model.json (TensorFlow's own Keras 3 doesn't)

PUBLIC_FOLDER = Path(__file__).parent / "public"


# CONVERTING


def load_tfjs_model(model_json, weight_files):
    """A Keras model from a TensorFlow.js layers model: its model.json, and its weight files by name"""
    topology = model_json.get("modelTopology")
    if topology is None:
        raise ValueError("model.json has no modelTopology: only layers models can be converted (tf.layers / ml5)")
    # (model.save() of a compiled model wraps it with its training settings)
    config = topology.get("model_config", topology)
    model = tf_keras.models.model_from_json(json.dumps(config))

    # the weights: each manifest group's files, joined, hold its weights one after another
    values = {}
    for group in model_json.get("weightsManifest", []):
        data = b"".join(get_weight_file(weight_files, path) for path in group["paths"])
        offset = 0
        for spec in group["weights"]:
            if "quantization" in spec:
                raise ValueError("quantized TensorFlow.js weights aren't supported: save the model without quantization")
            dtype = np.dtype(spec["dtype"])
            count = int(np.prod(spec["shape"]))
            values[spec["name"]] = np.frombuffer(data, dtype, count, offset).reshape(spec["shape"])
            offset += count * dtype.itemsize

    # (Keras names weights like "dense_Dense1/kernel:0"; TensorFlow.js like "dense_Dense1/kernel")
    pairs = []
    for weight in model.weights:
        name = weight.name.split(":")[0]
        if name not in values:
            raise ValueError(f"the weights don't have {name}")
        pairs.append((weight, values[name]))
    tf_keras.backend.batch_set_value(pairs)
    return model


def get_weight_file(weight_files, path):
    name = path.split("/")[-1]
    if name in weight_files:
        return weight_files[name]
    if len(weight_files) == 1:
        # (model.save() names the file "model.weights.bin" whatever the manifest says)
        return next(iter(weight_files.values()))
    raise ValueError(f"missing the weight file {name}")


def convert_to_tflite(model, quantize=None, representative_data=None):
    """The model as a .tflite (batch size 1, as devices run it). quantize: None (float) or "int8" """
    input_shape = [1, *model.inputs[0].shape[1:]]
    run = tf.function(lambda inputs: model(inputs, training=False))
    concrete_function = run.get_concrete_function(tf.TensorSpec(input_shape, tf.float32))
    converter = tf.lite.TFLiteConverter.from_concrete_functions([concrete_function], model)

    if quantize == "int8":
        if not representative_data:
            raise ValueError("int8 quantization needs representativeData: sample inputs from the training data")

        def representative_dataset():
            for sample in representative_data:
                yield [np.array(sample, dtype=np.float32).reshape(input_shape)]

        converter.optimizations = [tf.lite.Optimize.DEFAULT]
        converter.representative_dataset = representative_dataset
        converter.target_spec.supported_ops = [tf.lite.OpsSet.TFLITE_BUILTINS_INT8]
        converter.inference_input_type = tf.int8
        converter.inference_output_type = tf.int8
    elif quantize:
        raise ValueError(f'unknown quantize "{quantize}" (leave it out for a float model, or "int8")')

    return converter.convert()


# THE SERVER


def parse_multipart(content_type, body):
    """The parts of a multipart/form-data body: { name: (filename, bytes) }"""
    message = email.parser.BytesParser(policy=email.policy.HTTP).parsebytes(
        b"Content-Type: " + content_type.encode() + b"\r\n\r\n" + body
    )
    parts = {}
    for part in message.iter_parts():
        name = part.get_param("name", header="content-disposition")
        parts[name] = (part.get_filename(), part.get_payload(decode=True))
    return parts


class Handler(BaseHTTPRequestHandler):
    def send_cors_headers(self):
        # any page can use the converter, including public pages reaching this computer (Chrome asks for the last one)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.send_header("Access-Control-Allow-Private-Network", "true")

    def send(self, status, body, content_type, headers={}):
        self.send_response(status)
        self.send_cors_headers()
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        for key, value in headers.items():
            self.send_header(key, value)
        self.end_headers()
        self.wfile.write(body)

    def send_error_json(self, status, message):
        self.send(status, json.dumps({"error": message}).encode(), "application/json")

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_cors_headers()
        self.end_headers()

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/status":
            self.send(200, json.dumps({"tensorflow": tf.__version__}).encode(), "application/json")
            return
        file = (PUBLIC_FOLDER / (path.lstrip("/") or "index.html")).resolve()
        if not file.is_relative_to(PUBLIC_FOLDER.resolve()) or not file.is_file():
            self.send_error_json(404, "not found")
            return
        self.send(200, file.read_bytes(), mimetypes.guess_type(file.name)[0] or "application/octet-stream")

    def do_POST(self):
        url = urlparse(self.path)
        if url.path != "/convert":
            self.send_error_json(404, "not found")
            return
        try:
            body = self.rfile.read(int(self.headers.get("Content-Length", 0)))
            parts = parse_multipart(self.headers.get("Content-Type", ""), body)
            if "model.json" not in parts:
                raise ValueError("send the model as model.save() does: model.json and its weights")
            model_json = json.loads(parts.pop("model.json")[1])
            representative_data = parts.pop("representativeData", (None, None))[1]
            representative_data = json.loads(representative_data) if representative_data else None
            weight_files = {(filename or name): data for name, (filename, data) in parts.items()}

            quantize = parse_qs(url.query).get("quantize", [None])[0]
            model = load_tfjs_model(model_json, weight_files)
            tflite = convert_to_tflite(model, quantize, representative_data)
        except Exception as error:
            traceback.print_exc()
            self.send_error_json(400, str(error))
            return
        print(f"converted a model: {len(tflite)} bytes{' (int8)' if quantize else ''}")
        self.send(200, tflite, "application/octet-stream", {"Content-Disposition": 'attachment; filename="model.tflite"'})


def main():
    parser = argparse.ArgumentParser(description="Converts TensorFlow.js models to TensorFlow Lite")
    parser.add_argument("--port", type=int, default=5050)
    parser.add_argument("--host", default="127.0.0.1", help='"0.0.0.0" for other devices on the network too')
    options = parser.parse_args()
    server = ThreadingHTTPServer((options.host, options.port), Handler)
    print(f"TensorFlow {tf.__version__}: converting at http://localhost:{options.port}/convert")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        sys.exit(0)


if __name__ == "__main__":
    main()
