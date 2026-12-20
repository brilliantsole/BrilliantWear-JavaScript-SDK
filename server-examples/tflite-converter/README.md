# TFLite converter

Converts TensorFlow.js models to TensorFlow Lite, so models trained in a web page (with TensorFlow.js, or ml5.js) can
run on your devices - recorded, trained, converted and uploaded on your own computer, without Edge Impulse.

`examples/tflite-training/` uses it: record motion or pressure, train, convert, upload, and see the device's
inferences.

Unlike the other server examples, it's Python, and doesn't use the SDK: TensorFlow's own converter is the reliable way
to make `.tflite` models, and it only runs in Python.

## Running it

It needs Python 3.10 to 3.13 (check with `python3 --version`; on macOS, `brew install python@3.12` gets one). Once:

```sh
cd server-examples/tflite-converter
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
```

(If `python3` is older, use the newer one by name to make the `.venv`, eg `python3.12 -m venv .venv`. Installing
TensorFlow downloads a few hundred MB.) Then, each time:

```sh
.venv/bin/python server.py
```

Run it with `.venv/bin/python`, not `python`: that's the Python TensorFlow was installed into. (On Windows:
`.venv\Scripts\pip` and `.venv\Scripts\python`.) Or with Docker, without installing Python:

```sh
docker build -t tflite-converter .
docker run --rm -p 5050:5050 tflite-converter
```

Options: `--port 5050`, and `--host 0.0.0.0` to let other devices on the network use it (only this computer can, by
default). http://localhost:5050 has a page to convert model files by hand.

## From a page

`model.save()` sends a model to it; the reply is the `.tflite`:

```js
const result = await model.save(tf.io.http("http://localhost:5050/convert"));
const tflite = await result.responses[0].arrayBuffer();
await device.uploadTfliteModel(tflite, { metadata }); // (classes, sensor types, sample interval...)
```

For ml5's `neuralNetwork`, the model is `neuralNetwork.neuralNetwork.model`. (ml5 normalizes its inputs outside the
model, so the device has to get them the same way: `examples/tflite-training/` trains with TensorFlow.js and scales
each sensor type with the model's `sensorScales` instead.)

**int8** models are about a third of the size and faster on devices. Add `?quantize=int8`, and send some of the
training inputs (as the model takes them) so the converter can choose the int8 scales:

```js
const result = await model.save(
  tf.io.http("http://localhost:5050/convert?quantize=int8", {
    fetchFunc: (url, init) => {
      init.body.append("representativeData", new Blob([JSON.stringify(sampleInputs)])); // eg 100 inputs
      return fetch(url, init);
    },
  }),
);
```

If it can't convert a model, it replies with status 400 and `{ "error": "..." }` (`model.save()` throws; read the
response in `fetchFunc` to show why, as `examples/tflite-training/` does).

## Which models

Layers models (`tf.sequential`, `tf.model`, ml5's `neuralNetwork`), converted with a batch size of 1 (as devices run
them). The device's firmware has a fixed set of TFLite operators: fully connected (`tf.layers.dense`), 2D convolutions
and pooling, softmax, and a few more (`device.tfliteInformation.operators`). `device.uploadTfliteModel` checks a model
against the device before uploading it, and says what doesn't fit.

## Pages on https

A page on `https://` (eg on GitHub Pages) can use the converter at `http://localhost:5050` in Chrome and Firefox (Chrome
may first ask whether the site can reach devices on your local network). Safari doesn't allow it: open the page from
`http://localhost` instead (eg `npm run dev` in the SDK).
