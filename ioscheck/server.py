import http.server, os, re, sys
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.mp4': 'video/mp4'}
    def log_message(self, *a): pass
    def do_GET(self):
        if self.path.startswith('/log?'):
            from urllib.parse import unquote
            print('PAGE', unquote(self.path[5:]), flush=True); self.send_response(204); self.end_headers(); return
        p = self.translate_path(self.path.split('?')[0]); r = self.headers.get('Range')
        if r and os.path.isfile(p):
            size = os.path.getsize(p); a, b = re.match(r'bytes=(\d*)-(\d*)', r).groups()
            a = int(a or 0); b = int(b or size - 1); b = min(b, size - 1)
            self.send_response(206); self.send_header('Content-Type', self.guess_type(p)); self.send_header('Accept-Ranges', 'bytes')
            self.send_header('Content-Range', f'bytes {a}-{b}/{size}'); self.send_header('Content-Length', str(b - a + 1)); self.end_headers()
            with open(p, 'rb') as f:
                f.seek(a)
                try: self.wfile.write(f.read(b - a + 1))
                except Exception: pass
            return
        return super().do_GET()
http.server.ThreadingHTTPServer(('127.0.0.1', 8000), H).serve_forever()
