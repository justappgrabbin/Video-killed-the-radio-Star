"""Speaks for Morph Drama through CosyVoice 2 or 3 (github.com/QwenAudio/CosyVoice, Apache 2.0).

CosyVoice's own fastapi server loads the voice sample and then hands it to code that loads it again, which fails.
This one passes the sample as a file, and answers the same address: POST /inference_instruct2.

    pip install fastapi uvicorn python-multipart
    python voice-server/server.py --cosyvoice /path/to/CosyVoice --model_dir /path/to/CosyVoice2-0.5B
"""
import argparse, functools, os, sys, tempfile, threading

p = argparse.ArgumentParser()
p.add_argument('--cosyvoice', required=True, help='the CosyVoice folder')
p.add_argument('--model_dir', required=True)
p.add_argument('--port', type=int, default=50000)
p.add_argument('--host', default='127.0.0.1')
args = p.parse_args()
sys.path[:0] = [args.cosyvoice, os.path.join(args.cosyvoice, 'third_party', 'Matcha-TTS')]

import numpy as np, torch, uvicorn
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import Response

# read the weights from disk as they are needed, so loading does not take twice the memory
torch.load = functools.partial(torch.load, mmap=True)
from cosyvoice.cli.cosyvoice import AutoModel

voice, one = AutoModel(model_dir=args.model_dir), threading.Lock()
app = FastAPI()


@app.post('/inference_instruct2')
def speak(tts_text: str = Form(), instruct_text: str = Form(), prompt_wav: UploadFile = File()):
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f:
        f.write(prompt_wav.file.read())
    try:
        with one:  # one line at a time
            parts = [j['tts_speech'] for j in voice.inference_instruct2(tts_text, instruct_text, f.name, stream=False)]
        x = torch.cat(parts, dim=1).numpy()[0]
        return Response((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes(), media_type='application/octet-stream')
    except Exception as e:
        raise HTTPException(500, str(e)[:200])
    finally:
        os.unlink(f.name)


uvicorn.run(app, host=args.host, port=args.port)
