from http.server import HTTPServer,BaseHTTPRequestHandler
from threading import Thread
class Local(BaseHTTPRequestHandler):
 def do_GET(self):
  if self.path!='/': self.send_error(404);return
  self.send_response(200); self.send_header('Content-Type','text/html; charset=utf-8'); self.send_header('Content-Length',str(len(self.server.body)));self.end_headers()
  self.wfile.write(self.server.body)
 def log_message(self,*args):pass
def goto(pg,html):
 web=HTTPServer(('127.0.0.1',0),Local)
 web.body=html.encode() if isinstance(html,str) else html
 Thread(target=web.serve_forever,daemon=True).start()
 try:pg.goto('http://127.0.0.1:'+str(web.server_port)+'/')
 finally:web.shutdown();web.server_close()
