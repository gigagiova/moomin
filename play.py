"""Optional local launcher for browsers that restrict file URLs."""
import os
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import webbrowser

os.chdir(Path(__file__).resolve().parent)
with ThreadingHTTPServer(("127.0.0.1", 0), SimpleHTTPRequestHandler) as server:
    url = f"http://127.0.0.1:{server.server_port}/"
    print(f"Open {url} to play. Press Ctrl+C to quit.")
    webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
