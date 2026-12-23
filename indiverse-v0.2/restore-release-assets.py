import hashlib, json, pathlib, sys, zipfile
root=pathlib.Path(__file__).resolve().parent
manifest=json.loads((root/'release-omissions.json').read_text())
with zipfile.ZipFile(sys.argv[1]) as z:
 for item in manifest:
  rel=item['path']
  data=z.read('INDIVERSE-v0.2/'+rel)
  if hashlib.sha256(data).hexdigest()!=item['sha256']:raise SystemExit('Hash mismatch: '+rel)
  path=root/rel
  if path.exists() and path.read_bytes()!=data:raise SystemExit('Would overwrite changed file: '+rel)
  path.parent.mkdir(parents=True,exist_ok=True)
  path.write_bytes(data)
print('Verified and restored',len(manifest),'files')
