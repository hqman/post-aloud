# Sources and licenses

Post Aloud is based on [Lector 1.5.0 by Dena Sohrabi](https://github.com/dena-sohrabi/lector/tree/365e87a7478b3c7dea9f09a19cc5bf02fb421375) and uses [GPL-3.0-only](LICENSE). Post Aloud changes the reading interface, adds X timeline and thread playback, and adapts the speech orchestration. The bundled speech assets retain their respective licenses. See the [asset notices](ai/NOTICE.txt).

## Speech model and voices

[Kokoro-82M v1.0 by hexgrad](https://huggingface.co/hexgrad/Kokoro-82M) and the [pinned ONNX export](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/tree/1939ad2a8e416c0acfeecc08a694d14ef25f2231) use [Apache 2.0](ai/Apache-2.0.txt). Lector adapted the quantized model to expose the existing token duration tensor as a second output for highlighting. The release includes that model as `ai/reader.onnx`, the tokenizer vocabulary in `ai/vocab.mjs`, and five unmodified English voice embeddings.

To reproduce the duration output, use [Lector's model conversion script](https://github.com/dena-sohrabi/lector/blob/365e87a7478b3c7dea9f09a19cc5bf02fb421375/scripts/model.py). In that upstream checkout, install Python's `onnx` package and run `python3 scripts/model.py path/to/model_quantized.onnx` using the pinned export above. The packaged extension includes the result.

[ONNX Runtime Web 1.31.1](https://www.npmjs.com/package/onnxruntime-web/v/1.31.1) provides the JavaScript loader and WebAssembly runtime under the [MIT license](ai/ORT-LICENSE.txt). See the [runtime source for v1.31.1](https://github.com/microsoft/onnxruntime/tree/v1.31.1).

## Pronunciation

Post Aloud includes the local pronunciation wrapper adapted by Lector, along with the WebAssembly engine, manifest, shared data, and English dictionary from [espeak-phonemizer 0.1.2](https://www.npmjs.com/package/espeak-phonemizer/v/0.1.2). The wrapper in [espeak.mjs](ai/espeak/src/espeak.mjs) loads packaged assets only. The release includes the entire `ai/espeak/dist` directory.

The [wrapper source](https://github.com/bernardoviotti/espeak-phonemizer/tree/4ff1fa8eb45d746f3670d17f75edb2b21d842d32) uses [eSpeak NG and ucd-tools](https://github.com/espeak-ng/espeak-ng/tree/724808c5a83f9ef95fdd0db886ba7ba537ff224a). See the [GPLv3 license](ai/eSpeak-COPYING.txt), [third-party notices](ai/espeak/THIRD_PARTY_NOTICES.md) and [build requirements](ai/espeak/BUILDING.md).

The paths in the upstream build guide and notices refer to the phonemizer source checkout. The [ucd-tools license](https://github.com/espeak-ng/espeak-ng/blob/724808c5a83f9ef95fdd0db886ba7ba537ff224a/src/ucd-tools/COPYING) is in the pinned eSpeak NG source tree.

To rebuild the upstream pronunciation assets with that toolchain, run

```sh
git clone https://github.com/bernardoviotti/espeak-phonemizer.git
cd espeak-phonemizer
git checkout 4ff1fa8eb45d746f3670d17f75edb2b21d842d32
git submodule update --init
npm run build
```
